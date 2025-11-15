const GoogleStrategy = require('passport-google-oauth20').Strategy;
const passport = require('passport');
const User = require('../models/User');

passport.use(new GoogleStrategy({
    clientID:process.env.GOOGLE_CLIENT_ID,
    clientSecret:process.env.GOOGLE_CLIENT_SECRET,
    callbackURL:'/api/users/auth/google/callback'
}, async (accessToken, refreshToken, profile, done) =>{
    try{
        let isLogin = true;
        let user = await User.findOne({email:profile.emails[0].value});
        if(!user){
            user = await User.create({
                isVerified:true,
                firstName:profile.name.givenName,
                lastName:profile.name.familyName,
                email:profile.emails[0].value,
                password:Math.random().toString(36).slice(-8),
                avatar: {
                    url:profile.photos[0].value
                }
            })
            isLogin = false;
        }
        return done(null, user={
            userId:user._id,
            firstName:user.firstName,
            lastName:user.lastName,
            email:user.email,
            avatar:user.avatar,
            isLogin
        })
    }catch(err){
        return done(err, null);
    }
}));