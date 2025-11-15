const multer = require('multer');

function errorHandler(err, req, res, next){
    console.log(err.stack);

    if(err instanceof multer.MulterError){
        return res.status(400).json({message:err.message})
    }

    if(err.isOperational){
        return res.status(err.statusCode).json({message:err.message});
    }

    res.status(500).json({message:"Internal Server Error"})
} 

module.exports = errorHandler;