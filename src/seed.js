const mongoose = require('mongoose');
const User = require('./models/User');
const Event = require('./models/Event');
const connectdb = require('./config/db');

const seed = async ()=>{
    await connectdb('mongodb://localhost:27017/Evook')
    const event = new Event({
        userId:new mongoose.Types.ObjectId('68a8cd1b941e7c816f8305c2'),
        title:"first event"
    })
    await event.save();
    console.log('data seeded ')
}

seed();
