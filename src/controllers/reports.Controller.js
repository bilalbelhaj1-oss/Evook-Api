const Report = require('../models/Report');
const AppError = require('../utils/AppError');

exports.addReport = async (req, res, next) => {
    const userId = req.user.userId;
    const { title, description, reportType} = req.body;

    try {
        const report = await Report.create({
            userId,
            title,
            description,
            reportType
        })

        res.status(200).json({
            success: true,
            report
        })
    } catch(err) {
        console.log(err);
        next(new AppError("Internal server Error", 500));
    }
}


exports.getReportsStat = async (req, res, next) => {
    const { status = 'all' } = req.query;

    try{
        let query;
        if(status && status !== 'all') {
            query.status = status
        }
        const [reports, reportsStat] = await Promise.all([
            Report.find(query).sort({ createdAt: -1 }),
            Report.aggregate([
                {
                    $group: {
                        _id: '$status',
                        count: {$sum: 1}
                    }
                }
            ])
        ])
     
        const formatedReportsStat = reportsStat.map(report=> {
            return {
                key: report._id,
                count: report.count
            }
        })
        res.status(200).json({
            reports,
            reportsStat: formatedReportsStat
        });
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}

exports.updateReportStatus = async (req, res, next) => {
    const { reportId, newStatus } = req.query;
    const allowedStatus = ['resolved', 'pending', 'flagged'];

    if(!allowedStatus.includes(newStatus)) {
        return next(new AppError('Invalid status', 400));
    }

    try{
        const report = await Report.findById(reportId);
        if(!report) {
            return next(new AppError("Report Not found", 404));
        }
        report.status = newStatus;
        await report.save();
        res.status(200).json(report);
    }catch(err) {
        console.log(err);
        next(new AppError('Internal Server Error', 500))
    }
}

exports.deleteReport = async (req, res, next) => {
    const { reportId } = req.params;

    try{
        const report = await Report.findById(reportId);
        if(!report) {
            return next(new AppError('Report Not found', 404));
        }
        await Report.findByIdAndDelete(reportId);
        res.status(200).json(report);
    } catch(err) {
        console.log(err);
        next(new AppError('Internal server error', 500));
    }
}