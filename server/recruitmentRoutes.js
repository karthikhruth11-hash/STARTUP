import { isAuthorizedAdminSession } from './db.js';
import { ensureRecruitmentSchema } from './recruitmentMigrations.js';
import {
  adminHireApplicant,
  adminManageExams,
  adminSaveInterviewEvaluation,
  adminScheduleInterview,
  adminUpdateApplicationStatus,
  getAdminIntroVideoFileAuthorized,
  getAdminIntroVideoMetadata,
  getApplicantPortalOverview,
  getEmployeeExamsWorkspace,
  getExamAttemptReport,
  getParticipantRoomJoinToken,
  getPrivateDocumentAuthorized,
  getWebRtcIceServers,
  listAdminApplications,
  listAdminExamsAndAttempts,
  listAdminInterviews,
  manageRecruitmentMessages,
  runRecruitmentIntegrityAudit,
  saveAdminIntroVideo,
  saveOrSubmitApplicantExam,
  saveOrSubmitEmployeeApplication,
  startApplicantExam,
  updateEmployeeOnboarding
} from './recruitmentDb.js';

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readRawBody(req, maxBytes = 18 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseJsonSafe(raw) {
  if (!raw || !raw.trim()) return {};
  return JSON.parse(raw);
}

function sendBinaryBuffer(res, req, { buffer, mimeType, fileName, download = false }) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  if (fileName) {
    const safeName = String(fileName).replace(/["\r\n]/g, '_');
    res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safeName}"`);
  }

  const total = buffer.length;
  const rangeHeader = req?.headers?.range;
  if (rangeHeader && String(mimeType || '').startsWith('video/')) {
    const match = String(rangeHeader).match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', end - start + 1);
        res.setHeader('Content-Type', mimeType || 'application/octet-stream');
        res.end(buffer.subarray(start, end + 1));
        return;
      }
    }
  }

  res.statusCode = 200;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', total);
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.end(buffer);
}

function sendServiceResult(res, result) {
  if (!result) {
    sendJson(res, 500, { ok: false, error: 'Empty service result.' });
    return;
  }
  sendJson(res, result.ok ? 200 : (result.status || 400), result);
}

export async function handleRecruitmentRequest({
  req,
  res,
  pathname,
  method,
  query = {},
  session,
  env = process.env,
  dbPath = null,
  options = {}
}) {
  if (!pathname.startsWith('/api/recruitment') && !pathname.startsWith('/api/admin/recruitment')) {
    return false;
  }

  const mailTransport = options?.mailTransport || null;

  try {
    // ----------------------------------------------------------------------
    // ADMIN-ONLY RECRUITMENT ROUTES (/api/admin/recruitment/*)
    // ----------------------------------------------------------------------
    if (pathname.startsWith('/api/admin/recruitment')) {
      if (!session) {
        sendJson(res, 401, { ok: false, error: 'Authentication required.' });
        return true;
      }
      if (!isAuthorizedAdminSession(session, env)) {
        sendJson(res, 403, { ok: false, error: 'Administrator access required.' });
        return true;
      }

      if (pathname === '/api/admin/recruitment/audit' && method === 'POST') {
        const result = runRecruitmentIntegrityAudit(dbPath);
        sendServiceResult(res, result);
        return true;
      }

      if (pathname === '/api/admin/recruitment/applications' && method === 'GET') {
        const result = listAdminApplications({
          status: query.status,
          department: query.department,
          qualification: query.qualification,
          skill: query.skill,
          q: query.q || query.search
        }, dbPath);
        sendJson(res, 200, { ok: true, ...result });
        return true;
      }

      const statusMatch = pathname.match(/^\/api\/admin\/recruitment\/applications\/([^/]+)\/status$/);
      if (statusMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const appId = decodeURIComponent(statusMatch[1]);
        const result = await adminUpdateApplicationStatus(session, appId, body, dbPath, env, mailTransport);
        sendServiceResult(res, result);
        return true;
      }

      const hireMatch = pathname.match(/^\/api\/admin\/recruitment\/applications\/([^/]+)\/hire$/);
      if (hireMatch && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const appId = decodeURIComponent(hireMatch[1]);
        const result = await adminHireApplicant(session, appId, body, dbPath, env, mailTransport);
        sendServiceResult(res, result);
        return true;
      }

      if (pathname === '/api/admin/recruitment/exams' && method === 'GET') {
        const result = listAdminExamsAndAttempts(dbPath);
        sendJson(res, 200, { ok: true, ...result });
        return true;
      }

      if (pathname === '/api/admin/recruitment/exams' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const result = adminManageExams(session, body, dbPath, env);
        sendServiceResult(res, result);
        return true;
      }

      if (pathname === '/api/admin/recruitment/intro-video' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req, 40 * 1024 * 1024));
        const result = saveAdminIntroVideo(session, body, dbPath, env);
        sendServiceResult(res, result);
        return true;
      }

      if (pathname === '/api/admin/recruitment/interviews' && method === 'GET') {
        const result = listAdminInterviews(dbPath);
        sendJson(res, 200, { ok: true, ...result });
        return true;
      }

      if (pathname === '/api/admin/recruitment/interviews/schedule' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const result = await adminScheduleInterview(session, body, dbPath, env, mailTransport);
        sendServiceResult(res, result);
        return true;
      }

      if (pathname === '/api/admin/recruitment/interviews/evaluate' && method === 'POST') {
        const body = parseJsonSafe(await readRawBody(req));
        const result = adminSaveInterviewEvaluation(session, body, dbPath, env);
        sendServiceResult(res, result);
        return true;
      }

      sendJson(res, 404, { ok: false, error: 'Admin recruitment endpoint not found.' });
      return true;
    }

    // ----------------------------------------------------------------------
    // CANDIDATE / AUTHENTICATED RECRUITMENT ROUTES (/api/recruitment/*)
    // ----------------------------------------------------------------------
    if (!session) {
      sendJson(res, 401, { ok: false, error: 'Please verify your email or sign in first.' });
      return true;
    }

    if (pathname === '/api/recruitment/portal' && method === 'GET') {
      const result = getApplicantPortalOverview(session, dbPath);
      sendServiceResult(res, result);
      return true;
    }

    if (pathname === '/api/recruitment/employee-exams' && method === 'GET') {
      const result = getEmployeeExamsWorkspace(session, dbPath);
      sendServiceResult(res, result);
      return true;
    }

    const reportMatch = pathname.match(/^\/api\/recruitment\/attempts\/([^/]+)\/report$/);
    if (reportMatch && method === 'GET') {
      const result = getExamAttemptReport(session, decodeURIComponent(reportMatch[1]), dbPath, env);
      sendServiceResult(res, result);
      return true;
    }

    if (pathname === '/api/recruitment/applications/draft' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      const result = await saveOrSubmitEmployeeApplication({
        session,
        payload: body,
        submitFinal: false,
        dbPath,
        env,
        mailTransport
      });
      sendServiceResult(res, result);
      return true;
    }

    if (pathname === '/api/recruitment/applications/submit' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      const result = await saveOrSubmitEmployeeApplication({
        session,
        payload: body,
        submitFinal: true,
        dbPath,
        env,
        mailTransport
      });
      sendServiceResult(res, result);
      return true;
    }

    const docMatch = pathname.match(/^\/api\/recruitment\/documents\/([^/]+)$/);
    if (docMatch && method === 'GET') {
      const docId = decodeURIComponent(docMatch[1]);
      const result = getPrivateDocumentAuthorized(session, docId, dbPath, env);
      if (!result.ok) {
        sendJson(res, result.status || 403, result);
        return true;
      }
      sendBinaryBuffer(res, req, {
        buffer: result.buffer,
        mimeType: result.doc.mime_type,
        fileName: result.doc.file_name,
        download: query.download === '1'
      });
      return true;
    }

    const examStartMatch = pathname.match(/^\/api\/recruitment\/exams\/([^/]+)\/start$/);
    if (examStartMatch && method === 'POST') {
      const examId = decodeURIComponent(examStartMatch[1]);
      const result = startApplicantExam(session, examId, dbPath);
      sendServiceResult(res, result);
      return true;
    }

    const attemptActionMatch = pathname.match(/^\/api\/recruitment\/attempts\/([^/]+)\/(save|submit)$/);
    if (attemptActionMatch && method === 'POST') {
      const attemptId = decodeURIComponent(attemptActionMatch[1]);
      const action = attemptActionMatch[2];
      const body = parseJsonSafe(await readRawBody(req));
      const result = saveOrSubmitApplicantExam(
        session,
        attemptId,
        { answers: body.answers || [], submit: action === 'submit' },
        dbPath
      );
      sendServiceResult(res, result);
      return true;
    }

    if (pathname === '/api/recruitment/intro-video/meta' && method === 'GET') {
      const intro = getAdminIntroVideoMetadata(dbPath);
      sendJson(res, 200, { ok: true, intro });
      return true;
    }

    if (pathname === '/api/recruitment/intro-video/stream' && method === 'GET') {
      const result = getAdminIntroVideoFileAuthorized(session, dbPath, env);
      if (!result.ok) {
        sendJson(res, result.status || 403, result);
        return true;
      }
      sendBinaryBuffer(res, req, {
        buffer: result.buffer,
        mimeType: result.mimeType,
        fileName: 'karvan-admin-intro.mp4',
        download: false
      });
      return true;
    }

    if (pathname === '/api/recruitment/interviews/ice-servers' && method === 'GET') {
      sendJson(res, 200, { ok: true, iceServers: getWebRtcIceServers(env) });
      return true;
    }

    const joinTokenMatch = pathname.match(/^\/api\/recruitment\/interviews\/([^/]+)\/join-token$/);
    if (joinTokenMatch && method === 'GET') {
      const scheduleId = decodeURIComponent(joinTokenMatch[1]);
      const result = getParticipantRoomJoinToken(session, scheduleId, dbPath, env);
      sendServiceResult(res, result);
      return true;
    }

    const onboardingMatch = pathname.match(/^\/api\/recruitment\/onboarding\/([^/]+)$/);
    if (onboardingMatch && method === 'POST') {
      const applicationId = decodeURIComponent(onboardingMatch[1]);
      const body = parseJsonSafe(await readRawBody(req));
      const result = updateEmployeeOnboarding(session, applicationId, body, dbPath, env);
      sendServiceResult(res, result);
      return true;
    }

    const messagesMatch = pathname.match(/^\/api\/recruitment\/messages\/([^/]+)$/);
    if (messagesMatch && (method === 'GET' || method === 'POST')) {
      const applicationId = decodeURIComponent(messagesMatch[1]);
      const body = method === 'POST' ? parseJsonSafe(await readRawBody(req)) : null;
      const result = manageRecruitmentMessages(session, applicationId, body, dbPath, env);
      sendServiceResult(res, result);
      return true;
    }

    if (pathname === '/api/recruitment/notifications/mark-read' && method === 'POST') {
      const body = parseJsonSafe(await readRawBody(req));
      const db = ensureRecruitmentSchema(dbPath);
      if (body.notificationId) {
        db.prepare(`UPDATE employee_notifications SET is_read = 1 WHERE id = ? AND LOWER(recipient_email) = ?`)
          .run(String(body.notificationId), String(session.email).toLowerCase());
      } else {
        db.prepare(`UPDATE employee_notifications SET is_read = 1 WHERE LOWER(recipient_email) = ?`)
          .run(String(session.email).toLowerCase());
      }
      sendJson(res, 200, { ok: true });
      return true;
    }

    sendJson(res, 404, { ok: false, error: 'Recruitment endpoint not found.' });
    return true;
  } catch (err) {
    const status = /too large/i.test(err?.message || '') ? 413 : 500;
    sendJson(res, status, { ok: false, error: err?.message || 'Recruitment route error.' });
    return true;
  }
}
