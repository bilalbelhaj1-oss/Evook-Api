const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    userId: {
        tyep: mongoose.Types.ObjectId,
        ref: 'User'
    },
    title: {
        type: String
    },
    description: {
        type: String
    },
    eventId: {
        type: mongoose.Types.ObjectId,
        ref: 'Event'
    },
    reportType: {
        type: String,
    },
    status: {
        type: String,
        enum: ['resolved', 'pending', 'flagged'],
        default: 'pending'
    }
}, { timestamps: true })

module.exports = mongoose.model('Report', reportSchema);