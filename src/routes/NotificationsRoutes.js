const express = require('express');
const notificationController = require('../controllers/NotificationsController');
const router = express.Router();
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// Get all notifications
router.get('/notifications', notificationController.getAllNotifications);

// Mark a single notification as read
router.put('/notifications/:id', notificationController.markNotificationAsRead);

// Delete a single notification
router.delete('/notifications/:id', notificationController.deleteNotification);

// Mark all notifications as read
router.put('/notifications', notificationController.markAllAsRead);

// Delete all notifications
router.delete('/notifications', notificationController.deleteAllNotifications);

module.exports = router;
