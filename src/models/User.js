const mongoose = require('mongoose');
const bcrypt = require('bcrypt')
const userSchema = new mongoose.Schema({
    firstName:{
        type:String,
        require:true,
        trim:true,
        min:[3, "First name must be at least 3 characters"],
        max:[50, "to many characters for the first name"]
    },
    lastName:{
        type:String,
        require:true,
        trim:true,
        min:[3, "last name must be at least 3 characters"],
        max:[50, "to many characters for the last name"]
    },
    email:{
        type:String,
        require:true,
        trim:true,
        match:[/^\S+@\S+\.\S+$/, 'Invalid email format'],
        lowercase:true,
        unique:true
    },
    phoneNumber:{
        type:String,
        trim:true,
    },
    password:{
        type:String,
        require:true,
        minlength:[8, 'password must be more then 8 characters']
    },
    isVerified:{
        type:Boolean,
        default:false
    },
    verificationToken:{
        type:String,
        default:null
    },
    verificationTokenExpires:{
        type:Date,
        default:null
    },
    passwordResetCode:{
        type:Number,
        default:null
    },
    passwordResetExpires:{
        type:Date,
        default:null
    },
    avatar:{
        url:String,
        publicId:String
    },
    role:{
        type:String,
        enum:['user', 'organizer'],
        default:'user'
    },
    interestedEvents:[{type:mongoose.Types.ObjectId,ref:'Event'}],
    savedEvents:[{type:mongoose.Types.ObjectId, ref:'Event'}],
    isBanned:{
        type:Boolean,
        default:false
    },
    stripeAccountId:{
        type:String,
        default:null
    },
    stripeCompleted:{
        type:Boolean,
        default:false
    } ,
    isDeleted:{
        type:Boolean,
        default:false
    },
    address:{
        type:String,
        default:null,
    },
    isBanned: {
        type: Boolean,
        default: false
    },
    isDeleted: {
        type: Boolean,
        default: false,
    }
},{ timestamps:true })

userSchema.pre('save', async function(next) {
    if(this.firstName){
        this.firstName = this.firstName.charAt(0).toUpperCase() + this.firstName.slice(1).toLowerCase();
    }
    if(this.lastName){
        this.lastName = this.lastName.charAt(0).toUpperCase() + this.lastName.slice(1).toLowerCase();
    }
    if(this.isModified('password')){
        this.password = await bcrypt.hash(this.password, 10);
    }
    next();
})

userSchema.methods.comparePassword = async function(candidatePassword){
    const res = await bcrypt.compare(candidatePassword, this.password);
    return res;
}

module.exports = mongoose.model('User', userSchema);