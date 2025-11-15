const User = require('../models/User');
const Admin = require('../models/Admin');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const Payment = require('../models/Payment');
const  AppError = require('../utils/AppError');
const bcrypt = require('bcrypt');
const { generatePassword } = require('../utils/generatePassword');
const { createToken } = require('../utils/helper');

const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

exports.getDashboardData = async (_, res, next) => {
    try{
        const [
            userCounts,
            eventCounts,
            revenue,
            topOrganizers
        ] = await Promise.all(
            [
                User.aggregate([
                    {
                        $group: {
                            _id: {
                                year: { $year: '$createdAt' },
                                month: { $month: '$createdAt' }
                            },
                            users: { $sum: 1 },
                            organizers: { $sum: { $cond: [{$eq: ['$role', 'organizer']}, 1, 0] } }
                        }
                    }, 
                    {
                        $sort: { '_id.year': 1, '_id.month': 1 }
                    }
                ]),
                Event.aggregate([
                    {
                        $group: {
                            _id:null,
                            totalEvents: { $sum: 1 },
                            activeEvents: { $sum: {$cond: [{$eq: ['$status', 'published']}, 1, 0]} }
                        }
                    }
                ]),
                Payment.aggregate([
                    {
                        $match: {
                            status:'success'
                        }
                    },
                    {
                        $group: {
                            _id: {
                                year: { $year: "$createdAt" },
                                month: { $month: "$createdAt"}
                            },
                            platformEarnings: { $sum: '$platformFees' }
                        }
                    },
                    {
                        $sort: { "_id.year": 1, "_id.month": 1 }
                    }
                ]),
                User.aggregate([
                    {
                        $match: {
                            role: 'organizer'
                        }
                    },
                    {
                        $lookup: {
                            from:'events',
                            localField:'_id',
                            foreignField:'userId',
                            as: 'events'
                        } 
                    },
                    {
                        $addFields: {
                            totalOrganizedEvents : { $size: { $ifNull: ['$events', []] } }
                        }
                    },
                    {
                        $project : {
                            'firstName':1,
                            'lastName':1,
                            'email':1,
                            'totalOrganizedEvents':1,
                        }
                    },
                    {
                        $sort: { 'totalOrganizedEvents': -1 }
                    },
                    {
                        $limit: 5
                    }
                ])
            ]
        )

        const totalUsers = userCounts.length > 0 ? userCounts.reduce((acc, val) => acc + val.users , 0) : 0;

        const organizers = userCounts.length > 0 ? userCounts.reduce((acc, val) => acc + val.organizers , 0) : 0;

        const {totalEvents = 0, activeEvents = 0 } = eventCounts[0] || {}; 

        const platformRevenue = revenue.length > 0 ? revenue.map(r=> ({
            month: monthNames[r._id.month - 1],
            revenue: r.platformEarnings,
        })) : 0;

        const usersGrowth = userCounts.length > 0 ?  userCounts.map(u=> {
            return {
                month: monthNames[u._id.month - 1],
                users: u.users
            }
        }) : [];
        
        const totalRevenue = platformRevenue.reduce((acc, val)=> {
            const value = val.revenue;
            return acc + value;
        }, 0);
        const data = {
            totalUsers,
            organizers,
            totalEvents,
            activeEvents,
            totalRevenue,
            platformRevenue,
            usersGrowth,
            topOrganizers
        }

        res.status(200).json(data);
    }catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}

exports.getEventsStat = async (req, res, next) => {
    const {
        status='all',
        dateFrom,
        dateTo
    } = req.query;

    console.log(dateFrom, dateTo);
    try{
        let query = {};
        if(status !== 'all') {
            query.status = status;
        }

        if(dateFrom &&  dateTo) {
            query.createdAt = {$gte: new Date(dateFrom), $lte: new Date(dateTo)}
        }
        // aggregation pipe line to get all the events in the database and get the the organizer of each event along side with tickets bokked for each event
        const [eventsStats, totalSoldTickets ,events] = await Promise.all([
            Event.aggregate([
                {
                    $group: {
                        _id: '$status',
                        count: {$sum: 1}
                    }
                }
            ]),
            Ticket.countDocuments({status: {$in: ['active', 'used']}}),
            Event.aggregate([
            {
                $match: query
            },
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'organizer'
                }
            },
            {
                $lookup: {
                    from: 'tickets',
                    localField:'_id',
                    foreignField:'eventId',
                    as: 'eventTickets'
                }
            },
            {
                $addFields: {
                    organizerFirst: '$organizer.firstName',
                    organizerLast: '$organizer.lastName'
                }
            },
            {
                $project: {
                    'eventTickets': 1,
                    'title': 1,
                    'status': 1,
                    'createdAt': 1,
                    'organizerFirst': 1,
                    'organizerLast': 1
                }
            }
        ])
        ])

        // format the evnts to include the platform revenue from each event and the total sold tickets along side with the formated name of the organizer
        const eventsData = events.map(event=> {

            const platformRevenue = event.eventTickets.reduce((acc, val)=> acc + (0.1*val.price) , 0);

            const organizerName = event.organizerFirst[0] + ' ' + event.organizerLast[0];

            const totalSoldTickets = event.eventTickets.filter(t=> ['used', 'active'].includes(t.status)).length;

            const formatedEvent = {...event, platformRevenue, organizerName, totalSoldTickets};

            delete formatedEvent.organizerFirst;
            delete formatedEvent.organizerLast;

            return formatedEvent
        })

        const totalEvents = eventsStats.length > 0 ? eventsStats.reduce((acc, val) => acc + val.count , 0) : 0
        const publishedEvents = eventsStats.length > 0 ? eventsStats.filter(event=> event._id === 'published')[0]?.count : 0 ;
        const upcomingEvents = eventsStats.length > 0 ? eventsStats.filter(event=> event._id === 'draft')[0]?.count : 0 ;

        const canceledEvents = eventsStats.length > 0 ? eventsStats.filter(event=> event._id === 'cancelled')[0]?.count : 0 ;


        console.log(eventsStats);

        const data = {
            totalEvents,
            publishedEvents:publishedEvents || 0,
            upcomingEvents: upcomingEvents || 0,
            totalSoldTickets,
            canceledEvents: canceledEvents || 0,
            events: eventsData,
        }

        res.status(200).json(data);
    }catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}

exports.getAllUsers = async (req, res, next) => {
    const { role='all' } = req.query;
    try {
        let users;
        let admins;
        if(role !== 'all') {
            if(role === 'admin') {
                admins = await Admin.find().select('firstName lastName email createdAt role isBanned ');
            } else {
                users = await User.find({ role }).select('firstName lastName email createdAt role ');
            }
        } else {
            admins = await Admin.find().select('firstName lastName email createdAt role '); 
            users = await User.find().select('firstName lastName email createdAt role ');
        }
        const usersStats = await User.aggregate([
            {
                $group: {
                    _id: '$role',
                    count: {$sum: 1}
                }
            }
        ])

        const totalUsers = usersStats.length > 0 ? usersStats.reduce((acc, val)=> acc + val.count , 0) : 0;

        const organizers = usersStats.length > 0 ? usersStats.filter(user=> user._id === 'organizer')[0].count : 0;

        const data = {
            totalUsers: totalUsers,
            organizers,
            totalAdmins: admins.length,
            users: [...users, ...admins]
        }

        console.log(data);
        res.status(200).json(data);

    } catch(err) {
        console.log(err);
        next(new AppError('Internal Server Error', 500));
    }
}

exports.addAdmin = async (req, res, next) => {
    const { firstName, lastName, email, phoneNumber } = req.body;

    try{
        const emailExists = await Admin.findOne({ email });
        if(emailExists) return next(new AppError('Admin with this email already exists', 400));
        const phoneExists = await Admin.findOne({ phoneNumber });
        if(phoneExists) return next(new AppError('Admin with this phone number already exists'));

        // generate a secure password
        const password = generatePassword();
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log(password);
        // create a new admin
        const newAdmin = new Admin({
            firstName,
            lastName,
            email,
            phoneNumber,
            password: hashedPassword
        })

        // send the password via email for admin login
        const data = await new Promise(resolve=> {setTimeout(()=>{resolve('hello')}, 1000)});
        console.log(data);
        await newAdmin.save();
        res.status(201).json({id: newAdmin._id})

    } catch(err) {
        console.log(err);
        next(new AppError('Internal server Error', 500))
    }
}

exports.deleteUser = async (req, res, next) => {
    const { userId, role } = req.body;
    try{
        let user;
        if(role === 'admin') {
            user = await Admin.findById(userId);
        } else {
            user = await User.findById(userId);
        }
        if(!userId) return next(new AppError('User not found', 404));
        user.isDeleted = true;
        await user.save();
        res.status(200).json({
            id: user._id
        })
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error check your code ', 500));
    }
}

exports.banUser = async (req, res, next) => {
    const { userId, role } = req.body;
    try{

        let user;
        if(role === 'admin') {
            user = await User.findById(userId);
        } else {
            user = await User.findById(userId);
        }

        if(!user) return next(new AppError('User not found', 404));
        user.isBanned = !user.isBanned;
        await user.save();
        res.status(200).json({
            id: user._id,
            isBanned: user.isBanned
        });
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}

exports.loginAdmin = async (req, res, next) => {
    const { email, password } = req.body;
    try{
        const admin = await Admin.findOne({ email });
        if(!admin) return next(new AppError('Invalid email address', 400));
        const passwordMatch = await bcrypt.compare(password, admin.password);
        if(!passwordMatch) return next(new AppError('Invalid password', 400));

        const payload = {
            userId: admin._id,
            firstName: admin.firstName,
            lastName: admin.lastName,
            role: 'admin',
            avatar: admin.avatar
        }

        const accessToken = createToken(payload, process.env.ACCESS_TOKEN_SECRET, '15m');
        const refreshToken = createToken(payload, process.env.REFRESH_TOKEN_SECRET, '15d');
        const isProd = process.env.NODE_ENV === 'production';
        res.cookie('accessToken', accessToken, {
            httpOnly: true,
            secure: isProd,
            sameSite : isProd ? 'None' : 'Lax',
            maxAge: 15 * 60 * 1000
        })

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: isProd,
            sameSite : isProd ? 'None' : 'Lax',
            maxAge: 15 * 24 * 60 * 60 * 1000
        })
        res.status(200).json({ accessToken, refreshToken })
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500))
    }
}

exports.getAdminInfo = async (req, res, next) => {
    const { userId } = req.user;
    try{
        const admin = await Admin.findById(userId).select('-password');
        if(!admin) return next(new AppError("Admin not found", 404));
        res.status(200).json(admin);
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}

exports.getAllPaymentHistory = async (req, res, next) => {
    const { status, operation, dateFrom, dateTo  } = req.query;
    try{
        // get recent ppayments 
        // get the platform earnings graph 
        // get all the payments with possibllity to filter by month 
        let query = {};
        if(status) {
            query.status = status;
        }
        if(operation) {
            query.operation = operation;
        }

        if(dateFrom && dateTo) {
            query.createdAt = { $gte: new Date(dateFrom) , $lte: new Date(dateTo) }
        }

        const [paymentsStats, payments] = await Promise.all([
            Payment.aggregate([
                {
                    $group: {
                        _id: {
                            year: { $year: '$createdAt' },
                            month: { $month: '$createdAt' }
                        },
                        earnings: { $sum: '$platformFees' }
                    }
                }, 
                {
                    $sort: {'_id.year': 1, '_id.month': 1}
                }
            ]),
            Payment.find().populate('recipientId', 'firstName lastName email').populate('senderId', 'firstName lastName email').populate('eventId', 'title').sort({createdAt: -1})
        ]);
        const formatedPaymentStats = paymentsStats.map(p=> {
            return {
                month: monthNames[p._id.month - 1],
                Revenue: p.earnings
            }
        })
        const totalPlatformEarnings = formatedPaymentStats.reduce((acc, val) => acc + val.revenue , 0)
        const data = {
            totalPlatformEarnings,
            stats: formatedPaymentStats,
            payments
        }
        res.status(200).json(data);
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}