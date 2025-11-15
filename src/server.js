const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path')
const dotenv = require('dotenv');
dotenv.config();
require('./config/googleAuth');
const connectdb = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const bookingController = require('./controllers/BookingController');
const app = express();
const PORT = 5000

// middleWare
app.use(cookieParser());
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,               
}));
app.use('/', express.static(path.join(__dirname, '../public')));

app.post('/api/webhook', express.raw({ type: 'application/json' }), bookingController.stripeWebhook);

// routes
const EventRoute = require('./routes/EventRoutes');
const BookingRoute = require('./routes/BookingRoutes');
const UserRoute = require('./routes/UsersRoutes');
const NotificationsRoutes = require('./routes/NotificationsRoutes');
const AdminRoutes = require('./routes/AdminRoutes');

app.use('/api/admin', AdminRoutes);
app.use(express.json());
app.use('/api', EventRoute);
app.use('/api/booking', BookingRoute);
app.use('/api/users', UserRoute);
app.use('/api', NotificationsRoutes);
app.get('/',(_, res)=>{
    res.sendFile(path.join(__dirname,'views', 'api.html'));
})
app.use(errorHandler);


// create server
connectdb(process.env.DB_URL)
   .then(()=>{
    console.log("Connecting to db ....")
     app.listen(PORT,()=>{
        console.log(`App Running on http://localhost:${PORT}`)
     })
   })
   .catch(err=> {
    console.log(err)
    console.log("Could not run the appication due to db connection problems")
   })