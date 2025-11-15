const mongoose = require('mongoose');

const TicketSchema = new mongoose.Schema({
    userId:{
        type:mongoose.Types.ObjectId,
        ref:'User'
    },
    userInfo:{
        firstName:String,
        lastName:String,
        email:String,
        phone:String
    },
    eventId:{
        type:mongoose.Types.ObjectId,
        ref:'Event'
    },
    ticketId:{
        type:mongoose.Types.ObjectId,
    },
    price:{
        type:Number,
    },
    QRcode:String,
    pdf:{
        data:Buffer,
        contentType:String
    },
    image:String,
    status:{
        type:String,
        enum:['active','canceled','used','gifted', 'expired','pending','processing'],
        default:'pending'
    },
    paymentIntentId:{
        type:String,
        default:null
    },
    ticketType:{
        type:String,
    }
},{timestamps:true})

module.exports = mongoose.model('Ticket', TicketSchema);