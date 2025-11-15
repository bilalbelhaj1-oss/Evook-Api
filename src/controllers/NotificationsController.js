const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
exports.getAllNotifications = async (req, res, next) => {
    const userId = req.user.userId;
    const { limit } = req.query;
    try{
        let notifications;
        if(limit){
           notifications = await Notification.find({ userId }).sort({createdAt: -1}).limit(Number(limit))
        }else{
          notifications = await Notification.find({ userId }).sort({createdAt: -1})
        }
        res.status(200).json({notifications})
    }catch(err){
        next(new AppError('Internal Server Error', 500))
    }
}

exports.markAllAsRead = async (req, res, next) => {
  const userId = req.user.userId;

  try {
    const result = await Notification.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true } }
    );

    if (result.matchedCount === 0) {
      return next(new AppError("No unread notifications found", 404));
    }

    res.status(200).json({
      status: "success",
      message: "All notifications marked as read",
      updatedCount: result.modifiedCount,
    });
  } catch (err) {
    next(new AppError(err.message || "Internal Server Error", 500));
  }
};

exports.markNotificationAsRead = async (req, res, next) => {
  const userId = req.user.userId;
  const id = req.params.id;

  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: id, userId, isRead: false }, // only unread ones
      { $set: { isRead: true } },
      { new: true } // return updated doc
    );

    if (!notif) {
      return next(new AppError("Notification not found or already read", 404));
    }

    res.status(200).json({
      status: "success",
      message: "Notification marked as read",
      notification: notif,
    });
  } catch (err) {
    next(new AppError(err.message || "Internal Server Error", 500));
  }
};


exports.deleteAllNotifications = async (req, res, next) => {
  const userId = req.user.userId;

  try {
    const result = await Notification.deleteMany({ userId });

    if (result.deletedCount === 0) {
      return next(new AppError("No notifications found", 404));
    }

    res.status(200).json({
      status: "success",
      message: "All notifications deleted",
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    next(new AppError(err.message || "Internal Server Error", 500));
  }
};

exports.deleteNotification = async (req, res, next) => {
  const userId = req.user.userId;
  const id = req.params.id;

  try {
    const notif = await Notification.findOneAndDelete({ _id: id, userId });

    if (!notif) {
      return next(new AppError("Notification not found", 404));
    }

    res.status(200).json({
      status: "success",
      message: "Notification deleted successfully",
      notificationId: id,
    });
  } catch (err) {
    next(new AppError(err.message || "Internal Server Error", 500));
  }
};

