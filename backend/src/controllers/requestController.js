const Request = require('../models/Request');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');

// Submit request
exports.submitRequest = async (req, res) => {
  try {
    const { type, date, hour, reason } = req.body;
    
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Check if request already exists
    const existingRequest = await Request.findOne({
      student: student._id,
      date: new Date(date),
      hour,
      type
    });

    if (existingRequest) {
      return res.status(400).json({ error: 'Request already submitted for this hour' });
    }

    // Create request
    const request = new Request({
      student: student._id,
      type,
      date,
      hour,
      reason,
      supportingDoc: req.file?.path
    });

    await request.save();

    res.status(201).json({
      message: 'Request submitted successfully',
      request
    });
  } catch (error) {
    console.error('Submit request error:', error);
    res.status(500).json({ error: 'Failed to submit request' });
  }
};

// Get student's requests
exports.getStudentRequests = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const requests = await Request.find({ student: student._id })
      .sort({ appliedDate: -1 });

    res.json(requests);
  } catch (error) {
    console.error('Get requests error:', error);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
};

// Get pending requests (Faculty)
exports.getPendingRequests = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ user: req.userId });
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const requests = await Request.find({ 
      status: 'pending',
      date: { $gte: new Date() }
    })
    .populate({
      path: 'student',
      populate: { path: 'user', select: 'name email dept' }
    })
    .sort({ appliedDate: 1 });

    // Filter by faculty's section
    const filteredRequests = requests.filter(r => 
      r.student.section === faculty.section
    );

    res.json(filteredRequests);
  } catch (error) {
    console.error('Get pending requests error:', error);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
};

// Process request (Faculty)
exports.processRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { status, remark } = req.body;

    const faculty = await Faculty.findOne({ user: req.userId });
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const request = await Request.findById(requestId).populate('student');
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    // Check if request belongs to faculty's section
    if (request.student.section !== faculty.section) {
      return res.status(403).json({ error: 'Not authorized to process this request' });
    }

    request.status = status;
    request.facultyRemark = remark;
    request.processedDate = new Date();
    request.processedBy = faculty._id;

    await request.save();

    // If approved, mark attendance as OD/permission/leave
    if (status === 'approved') {
      const Attendance = require('../models/Attendance');
      const attendance = new Attendance({
        student: request.student._id,
        date: request.date,
        hour: request.hour,
        status: request.type,
        markedBy: faculty.user
      });
      await attendance.save();
    }

    res.json({
      message: `Request ${status} successfully`,
      request
    });
  } catch (error) {
    console.error('Process request error:', error);
    res.status(500).json({ error: 'Failed to process request' });
  }
};