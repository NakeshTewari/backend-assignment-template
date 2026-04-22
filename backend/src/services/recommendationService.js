const mongoose = require("mongoose");
const Program = require("../models/Program");
const Student = require("../models/Student");
const HttpError = require("../utils/httpError");
const cacheService = require("./cacheService");

async function buildProgramRecommendations(studentId) {
  const student = await Student.findById(studentId).lean();
  if (!student) throw new HttpError(404, "Student not found.");

 
  const cacheKey = `recommendations:${studentId}`;
  const cached = cacheService.get(cacheKey);
  if (cached) {
    return { ...cached, meta: { ...cached.meta, cache: "hit" } };
  }

  const studentObjectId = new mongoose.Types.ObjectId(studentId);

  const recommendations = await Program.aggregate([
    {
      $match: {
        country: { $in: student.targetCountries || [] },
      },
    },
    {
      $addFields: {
        countryScore: {
          $cond: [{ $in: ["$country", student.targetCountries || []] }, 35, 0],
        },
        fieldScore: {
          $cond: [
            {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: student.interestedFields || [],
                      as: "f",
                      cond: {
                        $regexMatch: {
                          input: "$field",
                          regex: { $concat: ["(?i)", "$$f"] },
                        },
                      },
                    },
                  },
                },
                0,
              ],
            },
            30,
            0,
          ],
        },
        budgetScore: {
          $cond: [
            { $lte: ["$tuitionFeeUsd", student.maxBudgetUsd || 0] },
            20,
            0,
          ],
        },
        intakeScore: {
          $cond: [
            { $in: [student.preferredIntake || "", "$intakes"] },
            10,
            0,
          ],
        },
        ieltsScore: {
          $cond: [
            {
              $gte: [
                student.englishTest?.score || 0,
                "$minimumIelts",
              ],
            },
            5,
            0,
          ],
        },
      },
    },
    {
      $addFields: {
        matchScore: {
          $add: [
            "$countryScore",
            "$fieldScore",
            "$budgetScore",
            "$intakeScore",
            "$ieltsScore",
          ],
        },
      },
    },
    {
      $match: { matchScore: { $gt: 0 } },
    },
    { $sort: { matchScore: -1 } },
    { $limit: 5 },
    {
      $addFields: {
        reasons: {
          $filter: {
            input: [
              {
                $cond: [
                  { $gt: ["$countryScore", 0] },
                  { $concat: ["Preferred country match: ", "$country"] },
                  null,
                ],
              },
              {
                $cond: [
                  { $gt: ["$fieldScore", 0] },
                  { $concat: ["Field alignment: ", "$field"] },
                  null,
                ],
              },
              {
                $cond: [
                  { $gt: ["$budgetScore", 0] },
                  "Within budget range",
                  null,
                ],
              },
              {
                $cond: [
                  { $gt: ["$intakeScore", 0] },
                  {
                    $concat: [
                      "Preferred intake available: ",
                      { $ifNull: [student.preferredIntake, ""] },
                    ],
                  },
                  null,
                ],
              },
              {
                $cond: [
                  { $gt: ["$ieltsScore", 0] },
                  "English test score meets requirement",
                  null,
                ],
              },
            ],
            as: "reason",
            cond: { $ne: ["$$reason", null] },
          },
        },
      },
    },
    {
      $project: {
        countryScore: 0,
        fieldScore: 0,
        budgetScore: 0,
        intakeScore: 0,
        ieltsScore: 0,
      },
    },
  ]);

  const payload = {
    data: {
      student: {
        id: student._id,
        fullName: student.fullName,
        targetCountries: student.targetCountries,
        interestedFields: student.interestedFields,
      },
      recommendations,
    },
    meta: {
      total: recommendations.length,
      implementationStatus: "mongodb-aggregation-pipeline",
      cache: "miss",
    },
  };


  cacheService.set(cacheKey, payload);

  return payload;
}

module.exports = { buildProgramRecommendations };