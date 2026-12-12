const { Router } = require('express');
const { Notification } = require('../models/database/Notification');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');
const { authenticateToken } = require('../middleware/rbacMiddleware');

const notificationRouter = Router();

const buildUserNotificationFilter = (user) => {
  const userId = user?.id;
  const userRole = (user?.role || '').toLowerCase();

  if (userRole === 'admin') {
    return {
      $or: [
        { recipient: userId },
        { recipient: null, targetRole: { $in: [null, 'admin'] } },
      ],
    };
  }

  // Non-admin users (seller, customer, manager, support) only see their own notifications
  return {
    $or: [
      { recipient: userId },
      { recipient: null, targetRole: userRole },
    ],
  };
};

// GET /api/ecommerce/notifications — returns notifications scoped to the logged-in user
notificationRouter.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = String(req.user.id);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const filter = buildUserNotificationFilter(req.user);

    if (req.query.type && req.query.type !== 'all') {
      filter.type = String(req.query.type).toLowerCase();
    }

    const docs = await Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const notifications = docs.map((d) => {
      const readByIds = Array.isArray(d.readBy) ? d.readBy.map((id) => String(id)) : [];
      return {
        id: d._id.toString(),
        _id: d._id.toString(),
        title: d.title,
        message: d.message,
        type: d.type,
        link: d.link || '',
        read: readByIds.includes(userId),
        createdAt: d.createdAt,
        time: d.createdAt ? new Date(d.createdAt).toLocaleString() : 'Just now',
      };
    });

    res.json(ApiResponse.success(notifications));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// PATCH /api/ecommerce/notifications/read-all — mark all user's notifications as read
notificationRouter.patch('/read-all', authenticateToken, async (req, res) => {
  try {
    const filter = buildUserNotificationFilter(req.user);
    await Notification.updateMany(filter, { $addToSet: { readBy: req.user.id } });
    res.json(ApiResponse.success(null, ['All notifications marked as read']));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

// PATCH /api/ecommerce/notifications/:id/read — mark single notification as read
notificationRouter.patch('/:id/read', authenticateToken, async (req, res) => {
  try {
    const filter = { _id: req.params.id, ...buildUserNotificationFilter(req.user) };
    const updated = await Notification.findOneAndUpdate(
      filter,
      { $addToSet: { readBy: req.user.id } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json(ApiResponse.fail('Notification not found', [], 404));
    }
    res.json(ApiResponse.success({ id: updated._id.toString(), read: true }));
  } catch (error) {
    res.status(500).json(ApiResponse.fail(error.message, [error.message], 500));
  }
});

module.exports = { notificationRouter };
