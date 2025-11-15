const mongoose =  require('mongoose');
const paymentSchema = new mongoose.Schema({
    recipientId:{
        type:mongoose.Types.ObjectId,
        ref:'User'
    },
    senderId:{
        type:mongoose.Types.ObjectId,
        ref:'User'
    },
    amount:{
        type: Number
    },
    platformFees:{
        type: Number
    },
    recievedAmount:{
        type: Number
    },
    paymentIntentId: String,
    ticketId:{
        type:mongoose.Types.ObjectId,
        ref:'Ticket'
    },
    status:{
        type:String,
        enum:['processing', 'success', 'failled'],
        default:'processing'
    },
    operation:{
        type:String,
        enum:['book', 'refunded']
    },
    m:{
        type:String
    },
    eventId: {
        type:mongoose.Types.ObjectId,
        ref:'Event'
    }
}, {timestamps: true})

module.exports = mongoose.model('Payment', paymentSchema)