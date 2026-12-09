const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Ensure isolated test database & test secrets before loading server/models
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/urban_stay_hub_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_urban_stay_hub';
// Disable SMTP during automated tests so OTPs are generated cleanly without external mail calls
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
// Force local fallback storage for deterministic test cleanup
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

const app = require('../server');
const Owner = require('../models/Owner');
const Verification = require('../models/Verification');
const Property = require('../models/Property');
const Enquiry = require('../models/Enquiry');
const AdminMessage = require('../models/AdminMessage');
const { removeVerificationDocument } = require('../utils/documentStorage');
const { deletePropertyImages } = require('../services/cloudinaryService');

// Minimal 1x1 PNG buffer for image upload tests
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
const TINY_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

let server;
let baseUrl;

const createdUploadDirs = [];

const requestJson = async (endpoint, options = {}) => {
  const res = await fetch(`${baseUrl}${endpoint}`, options);
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, body };
};

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([
    Owner.deleteMany({}),
    Verification.deleteMany({}),
    Property.deleteMany({}),
    Enquiry.deleteMany({}),
    AdminMessage.deleteMany({})
  ]);

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  // Clean up test files created during tests
  const owners = await Owner.find({});
  for (const owner of owners) {
    if (owner.documentReference) {
      removeVerificationDocument(owner.documentReference);
      const docDir = path.resolve(__dirname, '..', owner.documentReference, '..', '..');
      if (docDir.includes(`${path.sep}uploads${path.sep}`)) {
        createdUploadDirs.push(docDir);
      }
    }
  }
  const props = await Property.find({});
  for (const prop of props) {
    await deletePropertyImages(prop.images);
  }

  for (const dir of createdUploadDirs) {
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  await Promise.all([
    Owner.deleteMany({}),
    Verification.deleteMany({}),
    Property.deleteMany({}),
    Enquiry.deleteMany({}),
    AdminMessage.deleteMany({})
  ]);

  await mongoose.connection.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Full End-to-End API, DB, Auth, Property, Search, Map, Enquiry, and Admin Workflow', async () => {
  // 1. Health check
  const health = await requestJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);

  // 2. Register Owner 1 with verification document
  const regForm = new FormData();
  regForm.append('fullName', 'Test Owner One');
  regForm.append('email', 'owner1@test.com');
  regForm.append('phone', '+977 9801111111');
  regForm.append('password', 'Password123!');
  regForm.append('verificationDocument', new Blob([TINY_PDF], { type: 'application/pdf' }), 'id.pdf');

  const regRes = await requestJson('/api/auth/register', { method: 'POST', body: regForm });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.success, true);

  // Check cooldown on resend OTP (should be 429 immediately)
  const cooldownRes = await requestJson('/api/auth/resend-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner1@test.com' })
  });
  assert.equal(cooldownRes.status, 429);

  // Replace OTP hash with known OTP '123456' to verify OTP flow deterministically
  const verRecord = await Verification.findOne({ email: 'owner1@test.com', purpose: 'REGISTRATION' });
  assert.ok(verRecord, 'Verification record should exist');
  verRecord.otpHash = await bcrypt.hash('123456', 10);
  await verRecord.save();

  // Invalid OTP check
  const badOtpRes = await requestJson('/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner1@test.com', otp: '000000' })
  });
  assert.equal(badOtpRes.status, 400);

  // Valid OTP check
  const verifyRes = await requestJson('/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner1@test.com', otp: '123456' })
  });
  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.body.token);
  assert.equal(verifyRes.body.owner.hasDocument, true);
  assert.equal(verifyRes.body.owner.password, undefined);
  const owner1Token = verifyRes.body.token;
  const owner1Id = verifyRes.body.owner.id;

  // Verify document is NOT exposed publicly without auth, but IS accessible via /api/auth/document
  const owner1Db = await Owner.findById(owner1Id);
  const publicDocAttempt = await fetch(`${baseUrl}/${owner1Db.documentReference}`);
  assert.equal(publicDocAttempt.status, 404);

  const unauthDocRes = await fetch(`${baseUrl}/api/auth/document`);
  assert.equal(unauthDocRes.status, 401);

  const authDocRes = await fetch(`${baseUrl}/api/auth/document`, {
    headers: { Authorization: `Bearer ${owner1Token}` }
  });
  assert.equal(authDocRes.status, 200);

  // 3. Forgot password & reset password
  const forgotRes = await requestJson('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner1@test.com' })
  });
  assert.equal(forgotRes.status, 200);

  const resetRecord = await Verification.findOne({ email: 'owner1@test.com', purpose: 'PASSWORD_RESET' });
  assert.ok(resetRecord);
  resetRecord.otpHash = await bcrypt.hash('654321', 10);
  await resetRecord.save();

  const resetRes = await requestJson('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'owner1@test.com',
      otp: '654321',
      newPassword: 'NewPassword123!'
    })
  });
  assert.equal(resetRes.status, 200);

  // Login with new password
  const loginRes = await requestJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner1@test.com', password: 'NewPassword123!' })
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);

  // Update profile
  const profileRes = await requestJson('/api/auth/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${owner1Token}`
    },
    body: JSON.stringify({ fullName: 'Updated Owner One', phone: '+977 9802222222' })
  });
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.body.owner.fullName, 'Updated Owner One');

  // 4. Create properties with multiple images
  const prop1Form = new FormData();
  prop1Form.append('title', 'Bright 2BHK Flat in Patan');
  prop1Form.append('propertyType', 'Flat');
  prop1Form.append('description', 'Spacious two bedroom flat with balcony and sunny living room.');
  prop1Form.append('monthlyRent', '22000');
  prop1Form.append('city', 'Lalitpur');
  prop1Form.append('address', 'Patan Dhoka, Ward 3');
  prop1Form.append('rooms', '2');
  prop1Form.append('bathrooms', '1');
  prop1Form.append('areaSqFt', '850');
  prop1Form.append('furnishing', 'Semi-Furnished');
  prop1Form.append('preferredTenant', 'Family');
  prop1Form.append('facilities', JSON.stringify(['WiFi', 'Parking', 'Water Supply']));
  prop1Form.append('location', JSON.stringify({ lat: 27.6756, lng: 85.3206 }));
  prop1Form.append('images', new Blob([TINY_PNG], { type: 'image/png' }), 'room1.png');
  prop1Form.append('images', new Blob([TINY_PNG], { type: 'image/png' }), 'room2.png');

  const createProp1 = await requestJson('/api/properties', {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner1Token}` },
    body: prop1Form
  });
  assert.equal(createProp1.status, 201);
  assert.equal(createProp1.body.property.images.length, 2);
  const prop1Id = createProp1.body.property._id;

  // Verify static property image is publicly served from the owner's own /image folder
  const ownerFolderMatch = owner1Db.documentReference.match(/^uploads[\\/]([^\\/]+)[\\/]/);
  assert.ok(ownerFolderMatch);
  const owner1Folder = ownerFolderMatch[1];
  assert.ok(createProp1.body.property.images[0].url.startsWith(`/uploads/${owner1Folder}/image/`));

  const propImageRes = await fetch(`${baseUrl}${createProp1.body.property.images[0].url}`);
  assert.equal(propImageRes.status, 200);
  const prop1SavedImgPaths = createProp1.body.property.images.map((img) =>
    path.join(__dirname, '..', img.url.replace(/^\//, ''))
  );
  prop1SavedImgPaths.forEach((p) => assert.equal(fs.existsSync(p), true));

  // Create second property (Unavailable room in Pokhara)
  const prop2Form = new FormData();
  prop2Form.append('title', 'Cozy Single Room Lakeside');
  prop2Form.append('propertyType', 'Room');
  prop2Form.append('description', 'Quiet single room near Lakeside with WiFi and hot water.');
  prop2Form.append('monthlyRent', '9000');
  prop2Form.append('city', 'Pokhara');
  prop2Form.append('address', 'Lakeside Road 6');
  prop2Form.append('rooms', '1');
  prop2Form.append('facilities', JSON.stringify(['WiFi', 'Hot Water']));
  prop2Form.append('isAvailable', 'false');
  prop2Form.append('images', new Blob([TINY_PNG], { type: 'image/png' }), 'pokhara.png');

  const createProp2 = await requestJson('/api/properties', {
    method: 'POST',
    headers: { Authorization: `Bearer ${owner1Token}` },
    body: prop2Form
  });
  assert.equal(createProp2.status, 201);
  const prop2Id = createProp2.body.property._id;

  // 5. Public Search & Combined Filters
  const publicAllAvailable = await requestJson('/api/properties');
  assert.equal(publicAllAvailable.status, 200);
  assert.equal(publicAllAvailable.body.properties.length, 1); // Only available property shown by default

  const filterSearch = await requestJson('/api/properties?search=Lalitpur&propertyType=Flat&minRent=15000&maxRent=25000&facilities=WiFi,Parking');
  assert.equal(filterSearch.status, 200);
  assert.equal(filterSearch.body.properties.length, 1);
  assert.equal(filterSearch.body.properties[0]._id, prop1Id);

  const filterNoMatch = await requestJson('/api/properties?facilities=WiFi,AC');
  assert.equal(filterNoMatch.status, 200);
  assert.equal(filterNoMatch.body.properties.length, 0);

  // Property details should never leak password or documentReference
  const detailRes = await requestJson(`/api/properties/${prop1Id}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.property.owner.password, undefined);
  assert.equal(detailRes.body.property.owner.documentReference, undefined);
  assert.equal(detailRes.body.property.location.lat, 27.6756);

  // 6. Edit property & toggle availability
  const updateForm = new FormData();
  updateForm.append('title', 'Bright 2BHK Flat in Patan Updated');
  updateForm.append('monthlyRent', '23500');
  const updateRes = await requestJson(`/api/properties/${prop1Id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${owner1Token}` },
    body: updateForm
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.property.monthlyRent, 23500);

  const toggleRes = await requestJson(`/api/properties/${prop2Id}/availability`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${owner1Token}`
    },
    body: JSON.stringify({ isAvailable: true })
  });
  assert.equal(toggleRes.status, 200);
  assert.equal(toggleRes.body.property.isAvailable, true);

  // 7. Create a second owner & test ownership authorization (must receive 403)
  const owner2Hash = await bcrypt.hash('Owner2Pass!', 10);
  await Owner.create({
    fullName: 'Owner Two',
    email: 'owner2@test.com',
    phone: '+977 9803333333',
    password: owner2Hash,
    isVerified: true
  });
  const owner2Login = await requestJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner2@test.com', password: 'Owner2Pass!' })
  });
  const owner2Token = owner2Login.body.token;

  const forbiddenDelete = await requestJson(`/api/properties/${prop1Id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${owner2Token}` }
  });
  assert.equal(forbiddenDelete.status, 403);

  // Owner 2 should not access admin endpoints
  const forbiddenAdmin = await requestJson('/api/admin/stats', {
    headers: { Authorization: `Bearer ${owner2Token}` }
  });
  assert.equal(forbiddenAdmin.status, 403);

  // 8. Visitor Enquiry workflow
  const enquiryRes = await requestJson('/api/enquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      propertyId: prop1Id,
      visitorName: 'Sita Sharma',
      visitorEmail: 'sita@example.com',
      visitorPhone: '+977 9841000000',
      message: 'Hello, can I visit this flat tomorrow morning?'
    })
  });
  assert.equal(enquiryRes.status, 201);
  const enquiryId = enquiryRes.body.enquiry._id;

  const ownerEnqRes = await requestJson('/api/enquiries/owner', {
    headers: { Authorization: `Bearer ${owner1Token}` }
  });
  assert.equal(ownerEnqRes.status, 200);
  assert.equal(ownerEnqRes.body.enquiries.length, 1);

  const enqStatusRes = await requestJson(`/api/enquiries/${enquiryId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${owner1Token}`
    },
    body: JSON.stringify({ status: 'replied' })
  });
  assert.equal(enqStatusRes.status, 200);
  assert.equal(enqStatusRes.body.enquiry.status, 'replied');

  // 9. Report Property & Admin Moderation Workflow
  const reportRes = await requestJson(`/api/properties/${prop2Id}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reporterName: 'Concerned Visitor',
      reporterEmail: 'visitor@example.com',
      reason: 'Listing price does not match description'
    })
  });
  assert.equal(reportRes.status, 201);

  const adminHash = await bcrypt.hash('AdminPass123!', 10);
  await Owner.create({
    fullName: 'Super Admin',
    email: 'admin@test.com',
    phone: '+977 9800000000',
    password: adminHash,
    isVerified: true,
    role: 'admin',
    verificationStatus: 'approved'
  });
  const adminLogin = await requestJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@test.com', password: 'AdminPass123!' })
  });
  const adminToken = adminLogin.body.token;

  const statsRes = await requestJson('/api/admin/stats', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.body.stats.totalOwners, 2);
  assert.equal(statsRes.body.stats.totalProperties, 2);
  assert.equal(statsRes.body.stats.flaggedProperties, 1);

  const adminDocRes = await fetch(`${baseUrl}/api/admin/owners/${owner1Id}/document`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(adminDocRes.status, 200);

  const approveOwnerRes = await requestJson(`/api/admin/owners/${owner1Id}/verification`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({ status: 'approved', note: 'Valid ID checked' })
  });
  assert.equal(approveOwnerRes.status, 200);
  assert.equal(approveOwnerRes.body.owner.verificationStatus, 'approved');

  // Admin owners list includes each owner's listed properties & facilities
  const adminOwnersRes = await requestJson('/api/admin/owners', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(adminOwnersRes.status, 200);
  const owner1AdminCard = adminOwnersRes.body.owners.find((o) => o.id === owner1Id);
  assert.ok(owner1AdminCard, 'Owner 1 should be listed for admin');
  assert.equal(owner1AdminCard.properties.length, 2);
  assert.ok(owner1AdminCard.properties.some((p) => p.facilities.includes('WiFi')));

  // Visitor support/scam message to Admin + admin message management
  const createSupportRes = await requestJson('/api/admin/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      senderName: 'Ramesh Visitor',
      senderEmail: 'ramesh@example.com',
      senderPhone: '+977 9800001111',
      subject: 'Suspicious listing check',
      message: 'Please verify if this listing is genuine before I visit.'
    })
  });
  assert.equal(createSupportRes.status, 201);
  const adminMsgId = createSupportRes.body.adminMessage._id;

  const ownerForbiddenMsgs = await requestJson('/api/admin/messages', {
    headers: { Authorization: `Bearer ${owner2Token}` }
  });
  assert.equal(ownerForbiddenMsgs.status, 403);

  const adminMsgsRes = await requestJson('/api/admin/messages', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(adminMsgsRes.status, 200);
  assert.equal(adminMsgsRes.body.messages.length, 1);

  const replyMsgRes = await requestJson(`/api/admin/messages/${adminMsgId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({ adminReply: 'We are reviewing this listing now.' })
  });
  assert.equal(replyMsgRes.status, 200);
  assert.equal(replyMsgRes.body.adminMessage.status, 'resolved');

  const delMsgRes = await requestJson(`/api/admin/messages/${adminMsgId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(delMsgRes.status, 200);

  const reportsListRes = await requestJson('/api/admin/reports', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(reportsListRes.status, 200);
  assert.equal(reportsListRes.body.properties.length, 1);

  const unpublishRes = await requestJson(`/api/admin/reports/${prop2Id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({ action: 'unpublish' })
  });
  assert.equal(unpublishRes.status, 200);
  assert.equal(unpublishRes.body.property.isAvailable, false);

  // 10. Delete property & verify cascaded enquiry + image cleanup from owner's image folder
  const deletePropRes = await requestJson(`/api/properties/${prop1Id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${owner1Token}` }
  });
  assert.equal(deletePropRes.status, 200);

  prop1SavedImgPaths.forEach((p) => assert.equal(fs.existsSync(p), false));

  const remainingEnquiries = await Enquiry.countDocuments({ property: prop1Id });
  assert.equal(remainingEnquiries, 0);
});

test('Cloudinary service uploads to per-owner image folder and destroys on delete', async () => {
  const { v2: cloudinary } = require('cloudinary');
  const cloudinaryService = require('../services/cloudinaryService');

  const tempFile = path.join(__dirname, 'temp-cloudinary-test.png');
  fs.writeFileSync(tempFile, TINY_PNG);

  process.env.CLOUDINARY_CLOUD_NAME = 'demo_cloud';
  process.env.CLOUDINARY_API_KEY = 'demo_key';
  process.env.CLOUDINARY_API_SECRET = 'demo_secret';

  const origUpload = cloudinary.uploader.upload;
  const origDestroy = cloudinary.uploader.destroy;
  const calls = { uploadOptions: null, destroyedId: null };

  cloudinary.uploader.upload = async (_filePath, opts) => {
    calls.uploadOptions = opts;
    return {
      secure_url: 'https://res.cloudinary.com/demo_cloud/image/upload/v1/urban-stay-hub/Rahul_123/image/sample.png',
      public_id: 'urban-stay-hub/Rahul_123/image/sample'
    };
  };
  cloudinary.uploader.destroy = async (publicId) => {
    calls.destroyedId = publicId;
    return { result: 'ok' };
  };

  try {
    const uploaded = await cloudinaryService.uploadPropertyImages(
      [{ path: tempFile, originalname: 'room.png' }],
      'Rahul_123'
    );
    assert.equal(calls.uploadOptions.folder, 'urban-stay-hub/Rahul_123/image');
    assert.equal(uploaded.length, 1);
    assert.equal(uploaded[0].publicId, 'urban-stay-hub/Rahul_123/image/sample');

    await cloudinaryService.deletePropertyImages(uploaded);
    assert.equal(calls.destroyedId, 'urban-stay-hub/Rahul_123/image/sample');
  } finally {
    cloudinary.uploader.upload = origUpload;
    cloudinary.uploader.destroy = origDestroy;
    process.env.CLOUDINARY_CLOUD_NAME = '';
    process.env.CLOUDINARY_API_KEY = '';
    process.env.CLOUDINARY_API_SECRET = '';
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }
});
