const { boolean } = require('joi');
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId:{
        type:mongoose.Types.ObjectId,
        ref:'User'
    },
    type:{
        type:String,
        enum:['info', 'error', 'success', 'update', 'warning'],
        default:'info'
    },
    title:{
        type:String,
        default:'New Notification'
    },
    message:{
        type:String,
        required:true
    },
    isRead:{
        type:Boolean,
        default:false
    }
    
}, { timestamps: true })

module.exports = mongoose.model('Notification', notificationSchema);