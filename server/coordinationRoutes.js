import { isAuthorizedAdminSession, getDb } from './db.js';
import {
  createTrainingClass,
  createTrainingSource,
  deleteTrainingSource,
  updateTrainingClassStatus,
  updateTrainingSource
} from './trainingAcademyDb.js';
import {
  adminActivateEmployeeFromCandidate,
  adminCoordinateInterview,
  adminManageDirectory,
  adminManageExternalExams,
  adminManageTasks,
  adminNotifyClassInvite,
  adminPostInterviewDecision,
  adminPublishAnnouncement,
  adminSavePrivateEvaluation,
  adminTransitionCandidateStage,
  candidateOpenExternalExam,
  candidateOpenLiveInterview,
  candidateSubmitQuestionPaperExam,
  employeeUpdateTask,
  getAdminCoordinationOverview,
  getEmployeeCoordinationPortal,
  listAdminCoordinationApplications,
  listAdminExternalExams
} from './coordinationDb.js';
import {
  adminDeleteDailyUpdate,
  adminEditDailyUpdate,
  adminUpdateClientProjectWorkspace,
  adminVerifyRupeeProjectPayment,
  clientSelectProjectAndCreateRupeeOrder,
  clientSubmitRupeeUtr,
  listClientProjectsForSession,
  listEmployeeAssignedClientProjects,
  postDailyProjectUpdate
} from './clientProjectSyncDb.js';

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function readRawBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) reject(new Error('Payload too large'));
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function parseJsonSafe(raw) {
  if (!raw || !raw.trim()) return {};
  return JSON.parse(raw);
}

function expandDepartmentEmails(dbPath, department, explicitEmails = []) {
  const merged = new Set(
    (Array.isArray(explicitEmails) ? explicitEmails : String(explicitEmails || '').split(/[\s,;]+/))
      .map((e) => String(e || '').trim().toLowerCase())
      .filter((e) => e.includes('@'))
  );
  const dept = String(department || '').trim();
  if (dept && dept.toUpperCase() !== 'ALL') {
    const db = getDb(dbPath);
    const rows = db.prepare(`SELECT email FROM users WHERE role = 'EMPLOYEE' AND status = 'Active' AND LOWER(department) = LOWER(?)`).all(dept);
    for (const r of rows) {
      if (r.email) merged.add(String(r.email).toLowerCase());
    }
  }
  return Array.from(merged);
}

export async function handleCoordinationRequest({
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
  if (!pathname.startsWith('/api/coordination')) {
    return false;
  }

  const mailTransport = options?.mailTransport || null;

  // All coordination routes require an authenticated session
  if (!session) {
    return sendJson(res, 401, { success: false, error: 'Authentication required.' }), true;
  }

  // Strictly enforce administrator verification on all /api/coordination/admin/* routes
  if (pathname.startsWith('/api/coordination/admin')) {
    if (!isAuthorizedAdminSession(session, env)) {
      return sendJson(res, 403, { success: false, error: 'Administrator privileges required.' }), true;
    }

    if (pathname === '/api/coordination/admin/overview' && method === 'GET') {
      const data = getAdminCoordinationOverview(session, dbPath, env);
      return sendJson(res, data.ok ? 200 : (data.status || 403), { success: data.ok, ...data }), true;
    }

    if (pathname === '/api/coordination/admin/applications' && method === 'GET') {
      const data = listAdminCoordinationApplications(query, dbPath);
      return sendJson(res, 200, { success: true, ...data }), true;
    }

    const stageMatch = pathname.match(/^\/api\/coordination\/admin\/applications\/([^/]+)\/stage$/);
    if (stageMatch && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminTransitionCandidateStage(session, decodeURIComponent(stageMatch[1]), body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    const activateMatch = pathname.match(/^\/api\/coordination\/admin\/applications\/([^/]+)\/activate$/);
    if (activateMatch && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminActivateEmployeeFromCandidate(session, decodeURIComponent(activateMatch[1]), body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    const decisionMatch = pathname.match(/^\/api\/coordination\/admin\/applications\/([^/]+)\/decision$/);
    if (decisionMatch && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminPostInterviewDecision(session, decodeURIComponent(decisionMatch[1]), body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/client-projects' && method === 'GET') {
      const result = listClientProjectsForSession(session, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 403), { success: result.ok, ...result }), true;
    }

    const adminVerifyRupeeMatch = pathname.match(/^\/api\/coordination\/admin\/client-projects\/([^/]+)\/verify-rupee$/);
    if (adminVerifyRupeeMatch && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminVerifyRupeeProjectPayment(session, decodeURIComponent(adminVerifyRupeeMatch[1]), body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    const adminUpdEditMatch = pathname.match(/^\/api\/coordination\/admin\/client-projects\/([^/]+)\/daily-updates\/([^/]+)$/);
    if (adminUpdEditMatch && (method === 'PUT' || method === 'PATCH')) {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = adminEditDailyUpdate(decodeURIComponent(adminUpdEditMatch[1]), decodeURIComponent(adminUpdEditMatch[2]), session, body, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }
    if (adminUpdEditMatch && method === 'DELETE') {
      const result = adminDeleteDailyUpdate(decodeURIComponent(adminUpdEditMatch[1]), decodeURIComponent(adminUpdEditMatch[2]), session, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    const adminUpdPostMatch = pathname.match(/^\/api\/coordination\/admin\/client-projects\/([^/]+)\/daily-updates$/);
    if (adminUpdPostMatch && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await postDailyProjectUpdate(decodeURIComponent(adminUpdPostMatch[1]), session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 201 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    const adminProjPatchMatch = pathname.match(/^\/api\/coordination\/admin\/client-projects\/([^/]+)$/);
    if (adminProjPatchMatch && (method === 'PATCH' || method === 'PUT')) {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminUpdateClientProjectWorkspace(session, decodeURIComponent(adminProjPatchMatch[1]), body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/examinations' && method === 'GET') {
      const data = listAdminExternalExams(dbPath);
      return sendJson(res, 200, { success: true, ...data }), true;
    }

    if (pathname === '/api/coordination/admin/examinations' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminManageExternalExams(session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/interviews' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminCoordinateInterview(session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/evaluations' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminSavePrivateEvaluation(session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/directory' && method === 'GET') {
      const result = adminManageDirectory(session, query, null, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 403), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/directory' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = adminManageDirectory(session, query, body, dbPath, env);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/tasks' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminManageTasks(session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/announcements' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const result = await adminPublishAnnouncement(session, body, dbPath, env, mailTransport);
      return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
    }

    if (pathname === '/api/coordination/admin/classes' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const assignedEmails = expandDepartmentEmails(dbPath, body.department, body.assignedEmails);
      const created = createTrainingClass(session, {
        ...body,
        meetingPlatform: body.meetingPlatform || 'ZOOM',
        assignedEmails,
        isPublished: body.isPublished !== false
      }, dbPath, env);
      if (created.ok && created.trainingClass && created.trainingClass.isPublished !== false) {
        await adminNotifyClassInvite({
          session,
          trainingClass: created.trainingClass,
          dbPath,
          env,
          mailTransport
        });
      }
      return sendJson(res, created.ok ? 201 : (created.status || 400), { success: created.ok, ...created }), true;
    }

    const classEditMatch = pathname.match(/^\/api\/coordination\/admin\/classes\/([^/]+)$/);
    if (classEditMatch && (method === 'PUT' || method === 'PATCH' || method === 'POST')) {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const patch = { ...body };
      if (body.department !== undefined || body.assignedEmails !== undefined) {
        patch.assignedEmails = expandDepartmentEmails(dbPath, body.department, body.assignedEmails);
      }
      const updated = updateTrainingClassStatus(session, decodeURIComponent(classEditMatch[1]), patch, dbPath, env);
      if (updated.ok && updated.trainingClass && (patch.notifyEmployees || patch.status === 'CANCELLED')) {
        await adminNotifyClassInvite({
          session,
          trainingClass: updated.trainingClass,
          dbPath,
          env,
          mailTransport
        });
      }
      return sendJson(res, updated.ok ? 200 : (updated.status || 400), { success: updated.ok, ...updated }), true;
    }

    if (pathname === '/api/coordination/admin/materials' && method === 'POST') {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const assignedEmails = expandDepartmentEmails(dbPath, body.department, body.assignedEmails);
      const created = createTrainingSource(session, { ...body, assignedEmails }, dbPath, env);
      return sendJson(res, created.ok ? 201 : (created.status || 400), { success: created.ok, ...created }), true;
    }

    const matMatch = pathname.match(/^\/api\/coordination\/admin\/materials\/([^/]+)$/);
    if (matMatch && (method === 'PUT' || method === 'PATCH')) {
      let body = {};
      try { body = parseJsonSafe(await readRawBody(req)); } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
      }
      const updated = updateTrainingSource(session, decodeURIComponent(matMatch[1]), body, dbPath, env);
      return sendJson(res, updated.ok ? 200 : (updated.status || 400), { success: updated.ok, ...updated }), true;
    }
    if (matMatch && method === 'DELETE') {
      const removed = deleteTrainingSource(session, decodeURIComponent(matMatch[1]), dbPath, env);
      return sendJson(res, removed.ok ? 200 : (removed.status || 400), { success: removed.ok, ...removed }), true;
    }

    return sendJson(res, 404, { success: false, error: 'Admin coordination endpoint not found.' }), true;
  }

  // Candidate & Employee portal routes (strictly scoped to session.email inside DB layer)
  if (pathname === '/api/coordination/employee/portal' && method === 'GET') {
    const portal = getEmployeeCoordinationPortal(session, dbPath, env);
    return sendJson(res, portal.ok ? 200 : (portal.status || 400), { success: portal.ok, ...portal }), true;
  }

  const examOpenMatch = pathname.match(/^\/api\/coordination\/candidate\/examinations\/([^/]+)\/open$/);
  if (examOpenMatch && method === 'POST') {
    const opened = candidateOpenExternalExam(session, decodeURIComponent(examOpenMatch[1]), dbPath);
    return sendJson(res, opened.ok ? 200 : (opened.status || 400), { success: opened.ok, ...opened }), true;
  }

  const examSubmitMatch = pathname.match(/^\/api\/coordination\/candidate\/examinations\/([^/]+)\/submit$/);
  if (examSubmitMatch && method === 'POST') {
    let body = {};
    try { body = parseJsonSafe(await readRawBody(req)); } catch {
      return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
    }
    const submitted = await candidateSubmitQuestionPaperExam(session, decodeURIComponent(examSubmitMatch[1]), body, dbPath, env, mailTransport);
    return sendJson(res, submitted.ok ? 200 : (submitted.status || 400), { success: submitted.ok, ...submitted }), true;
  }

  const interviewOpenMatch = pathname.match(/^\/api\/coordination\/candidate\/interviews\/([^/]+)\/open$/);
  if (interviewOpenMatch && method === 'POST') {
    const opened = candidateOpenLiveInterview(session, decodeURIComponent(interviewOpenMatch[1]), dbPath);
    return sendJson(res, opened.ok ? 200 : (opened.status || 400), { success: opened.ok, ...opened }), true;
  }

  const taskUpdateMatch = pathname.match(/^\/api\/coordination\/employee\/tasks\/([^/]+)$/);
  if (taskUpdateMatch && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    let body = {};
    try { body = parseJsonSafe(await readRawBody(req)); } catch {
      return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
    }
    const updated = employeeUpdateTask(session, decodeURIComponent(taskUpdateMatch[1]), body, dbPath);
    return sendJson(res, updated.ok ? 200 : (updated.status || 400), { success: updated.ok, ...updated }), true;
  }

  // Client ₹1 Project Selection & Live Progress/Repo Sync Routes
  if (pathname === '/api/coordination/client-projects' && method === 'GET') {
    const result = listClientProjectsForSession(session, dbPath, env);
    return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
  }

  if (pathname === '/api/coordination/client-projects/select' && method === 'POST') {
    let body = {};
    try { body = parseJsonSafe(await readRawBody(req)); } catch {
      return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
    }
    const result = await clientSelectProjectAndCreateRupeeOrder(session, body, dbPath, env, mailTransport);
    return sendJson(res, result.ok ? 201 : (result.status || 400), { success: result.ok, ...result }), true;
  }

  const clientUtrMatch = pathname.match(/^\/api\/coordination\/client-projects\/([^/]+)\/submit-utr$/);
  if (clientUtrMatch && method === 'POST') {
    let body = {};
    try { body = parseJsonSafe(await readRawBody(req)); } catch {
      return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
    }
    const result = await clientSubmitRupeeUtr(session, decodeURIComponent(clientUtrMatch[1]), body, dbPath, env, mailTransport);
    return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
  }

  // Employee Daily Work Updates for Assigned Client Projects
  if (pathname === '/api/coordination/employee/client-projects' && method === 'GET') {
    const result = listEmployeeAssignedClientProjects(session, dbPath, env);
    return sendJson(res, result.ok ? 200 : (result.status || 400), { success: result.ok, ...result }), true;
  }

  const empDailyMatch = pathname.match(/^\/api\/coordination\/employee\/client-projects\/([^/]+)\/daily-update$/);
  if (empDailyMatch && method === 'POST') {
    let body = {};
    try { body = parseJsonSafe(await readRawBody(req)); } catch {
      return sendJson(res, 400, { success: false, error: 'Invalid JSON payload.' }), true;
    }
    const result = await postDailyProjectUpdate(decodeURIComponent(empDailyMatch[1]), session, body, dbPath, env, mailTransport);
    return sendJson(res, result.ok ? 201 : (result.status || 400), { success: result.ok, ...result }), true;
  }

  return sendJson(res, 404, { success: false, error: 'Coordination endpoint not found.' }), true;
}
