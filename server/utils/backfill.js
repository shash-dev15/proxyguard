const Session = require('../models/Session');
const Classroom = require('../models/Classroom');
const AttendanceRecord = require('../models/AttendanceRecord');
const ProxyAttemptLog = require('../models/ProxyAttemptLog');

/**
 * Idempotently backfills teacherId, classroomId, subjectCode, and subjectName
 * onto legacy Classroom, AttendanceRecord, and ProxyAttemptLog documents from their Session.
 */
async function backfillLegacyTeacherTelemetry() {
  let updatedClassrooms = 0;
  const legacyClassrooms = await Classroom.find({
    $or: [{ teacherId: { $exists: false } }, { teacherId: null }],
  })
    .select('_id')
    .lean();

  if (legacyClassrooms.length > 0) {
    const clsIds = legacyClassrooms.map((c) => c._id);
    const [fullLegacyDocs, clsSessions] = await Promise.all([
      Classroom.find({ _id: { $in: clsIds } }).select('_id roomNumber').lean(),
      Session.find({ classroomId: { $in: clsIds } }).select('classroomId teacherId').lean(),
    ]);
    const clsTeacherMap = new Map();
    for (const s of clsSessions) {
      const k = String(s.classroomId);
      if (!clsTeacherMap.has(k) && s.teacherId) {
        clsTeacherMap.set(k, s.teacherId);
      }
    }
    for (const cls of fullLegacyDocs) {
      const tid = clsTeacherMap.get(String(cls._id));
      if (!tid) continue;
      const existingOwned = await Classroom.findOne({
        teacherId: tid,
        roomNumber: cls.roomNumber,
      })
        .select('_id')
        .lean();

      if (existingOwned) {
        await Promise.all([
          Session.updateMany({ classroomId: cls._id }, { $set: { classroomId: existingOwned._id } }),
          AttendanceRecord.updateMany({ classroomId: cls._id }, { $set: { classroomId: existingOwned._id } }),
          ProxyAttemptLog.updateMany({ classroomId: cls._id }, { $set: { classroomId: existingOwned._id } }),
          Classroom.deleteOne({ _id: cls._id }),
        ]);
      } else {
        await Classroom.updateOne({ _id: cls._id }, { $set: { teacherId: tid } });
      }
      updatedClassrooms += 1;
    }
  }

  const [missingAttendance, missingProxies] = await Promise.all([
    AttendanceRecord.find({
      $or: [
        { teacherId: { $exists: false } },
        { teacherId: null },
        { classroomId: { $exists: false } },
        { classroomId: null },
      ],
    })
      .select('_id sessionId')
      .lean(),
    ProxyAttemptLog.find({
      $or: [
        { teacherId: { $exists: false } },
        { teacherId: null },
        { classroomId: { $exists: false } },
        { classroomId: null },
      ],
    })
      .select('_id sessionId')
      .lean(),
  ]);

  const neededSessionIds = Array.from(
    new Set(
      [...missingAttendance, ...missingProxies]
        .map((doc) => doc.sessionId && String(doc.sessionId))
        .filter(Boolean)
    )
  );

  if (neededSessionIds.length === 0) {
    return { updatedAttendance: 0, updatedProxies: 0 };
  }

  const sessions = await Session.find({ _id: { $in: neededSessionIds } })
    .select('_id teacherId classroomId subjectCode subjectName')
    .lean();
  const sessionMap = new Map(sessions.map((s) => [String(s._id), s]));

  let updatedAttendance = 0;
  if (missingAttendance.length > 0) {
    const ops = [];
    for (const rec of missingAttendance) {
      const parent = sessionMap.get(String(rec.sessionId));
      if (!parent) continue;
      ops.push({
        updateOne: {
          filter: { _id: rec._id },
          update: {
            $set: {
              teacherId: parent.teacherId,
              classroomId: parent.classroomId,
              ...(parent.subjectCode ? { subjectCode: parent.subjectCode } : {}),
              ...(parent.subjectName ? { subjectName: parent.subjectName } : {}),
            },
          },
        },
      });
    }
    if (ops.length > 0) {
      const res = await AttendanceRecord.bulkWrite(ops);
      updatedAttendance = res.modifiedCount || 0;
    }
  }

  let updatedProxies = 0;
  if (missingProxies.length > 0) {
    const ops = [];
    for (const log of missingProxies) {
      const parent = sessionMap.get(String(log.sessionId));
      if (!parent) continue;
      ops.push({
        updateOne: {
          filter: { _id: log._id },
          update: {
            $set: {
              teacherId: parent.teacherId,
              classroomId: parent.classroomId,
              ...(parent.subjectCode ? { subjectCode: parent.subjectCode } : {}),
              ...(parent.subjectName ? { subjectName: parent.subjectName } : {}),
            },
          },
        },
      });
    }
    if (ops.length > 0) {
      const res = await ProxyAttemptLog.bulkWrite(ops);
      updatedProxies = res.modifiedCount || 0;
    }
  }

  return { updatedClassrooms, updatedAttendance, updatedProxies };
}

module.exports = { backfillLegacyTeacherTelemetry };
