
const { JobAlert, Notification, MatchedJob} = require('../models');
const { searchJobs } = require('../services/yubhubService');

// GET /api/job-matching/search
exports.searchMyAlerts = async (req, res, next) => {
  try {
    const alerts = await JobAlert.find({
      userID: req.userId,
      active: true
    });

    if (alerts.length === 0) {
      return res.status(200).json({
        message: 'No active job alerts found.',
        totalAlerts: 0,
        totalNewMatches: 0,
        searches: []
      });
    }

    const searches = [];
    let totalNewMatches  = 0;

    for (const alert of alerts) {
      const results = await searchJobs(
        alert.role,
        alert.location
      );

      const jobs = results.data?.jobs || [];
      let newMatches = 0;

      for (const job of jobs)
      {
        if(!job.id)
        {
            continue;
        }
        const jobData = {
          jobID: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          salaryRange: job.salary_range,
          workArrangement: job.work_arrangement,
          experienceLevel: job.experience_level,
          category: job.category,
          industry: job.industry,
          sourceUrl: job.source_url,
          companyLogoUrl: job.company_logo_url,
          enrichedAt: job.enriched_at
        };

        const saveResult = await MatchedJob.updateOne(
          {
            userID: req.userId,
            jobID: job.id
          },
          {
            $setOnInsert: jobData,
            $addToSet: {
              matchedAlerts: alert._id
            }
          },
          {
            upsert: true
          }
        );

        // upsertedCount is 1 only when a new job was inserted
        if (saveResult.upsertedCount === 1) 
        {
          newMatches++;

          // Create a notification for newly discovered jobs
          await Notification.create({
            userID: req.userId,
            type: 'job',
            title: `New job match: ${job.title || 'Not listed'}`,
            description: `${job.company || 'Not listed'} - ${job.location || 'Not listed'}`,
            relatedJobAlert: alert._id
          });

        }
      }

      totalNewMatches += newMatches;

      searches.push({
        alertId: alert._id,
        role: alert.role,
        location: alert.location,
        count: results.data?.count || 0,
        newMatches,
        jobs
      });
    }

    return res.status(200).json({
      totalAlerts: alerts.length,
      totalNewMatches,
      searches
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/job-matching
exports.getMatchedJobs = async (req, res, next) => {
    try {
        const matchedJobs = await MatchedJob.find({
            userID: req.userId
        })
        .populate('matchedAlerts', 'role location')
        .sort({ createdAt: -1 });

        return res.status(200).json({
            totalMatches: matchedJobs.length,
            matchedJobs
        });

    } catch (error) {
        next(error);
    }
};


// DELETE /api/job-matching/:id
exports.deleteMatchedJob = async (req, res, next) => {
    try {
        const deletedJob = await MatchedJob.findOneAndDelete({
            _id: req.params.id,
            userID: req.userId
        });

        if (!deletedJob) {
            return res.status(404).json({
                error: 'Matched job not found.'
            });
        }

        return res.status(200).json({
            message: 'Matched job deleted successfully.',
            deletedJobId: deletedJob._id
        });

    } catch (error) {
        next(error);
    }
};

