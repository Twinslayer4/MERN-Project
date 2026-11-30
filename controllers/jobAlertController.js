const {JobAlert, Notification } = require('../models');

// POST /api/alerts/jobs
exports.createJobAlert = async (req, res, next) => {
  try {
    const { role, location, frequency } = req.body || {};

    if (typeof role !== 'string' || typeof location !== 'string' || !role.trim() || !location.trim()) {
      return res.status(400).json({
        error: 'Role and location are required'
      });
    }

    if (role.trim().length > 200 || location.trim().length > 200) {
      return res.status(400).json({ error: 'Role and location must be at most 200 characters' });
    }

    if (
      frequency &&
      !['instant', 'daily', 'weekly'].includes(frequency)
    ) {
      return res.status(400).json({
        error: 'Invalid alert frequency'
      });
    }

    const jobAlert = await JobAlert.create({
      userID: req.userId,
      role: role.trim(),
      location: location.trim(),
      frequency: frequency || 'instant'
    });

    return res.status(201).json(jobAlert);
  } catch (error) {
    next(error);
  }
};

// GET /api/alerts/jobs
exports.getJobAlerts = async (req, res, next) => {
  try {
    const alerts = await JobAlert.find({
      userID: req.userId
    }).sort({ createdAt: -1 });

    return res.status(200).json(alerts);
  } catch (error) {
    next(error);
  }
};

// DELETE /api/alerts/jobs/:id
exports.deleteJobAlert = async (req, res, next) => {
  try {
    const alert = await JobAlert.findOneAndDelete({
      _id: req.params.id,
      userID: req.userId
    });

    if (!alert) {
      return res.status(404).json({
        error: 'Job alert not found'
      });
    }

    return res.status(200).json({
      message: 'Job alert deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/alerts
exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({
      userID: req.userId
    }).sort({ createdAt: -1 });

    return res.status(200).json(notifications);
  } catch (error) {
    next(error);
  }
};

// PATCH /api/alerts/:id/read
exports.markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        userID: req.userId
      },
      {
        read: true
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        error: 'Notification not found'
      });
    }

    return res.status(200).json(notification);
  } catch (error) {
    next(error);
  }
};
