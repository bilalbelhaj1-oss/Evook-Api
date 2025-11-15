const mongoose = require('mongoose');

const connectdb = async (url)=>{
    try{
        await mongoose.connect(url);
        console.log('Db connected');
    }catch(err){
        console.log(err);
        throw new Error("Could not connect to your database")
    }
} 

module.exports = connectdb;