
const adminController = require('../controllers/AdminController');
const express = require('express');

const router = express.Router();

router.get('/dashboard', adminController.getDashboardData);
router.get('/events', adminController.getEventsStat);
router.get('/users', adminController.getAllUsers);
router.post('/addAdmin', adminController.addAdmin);
router.get('/payments', adminController.getAllPaymentHistory);
router.put('/deleteUser', adminController.deleteUser);
router.put('/banUser', adminController.banUser);
router.post('/login', adminController.loginAdmin);
router.get('/info', adminController.getAdminInfo);

module.exports = router;