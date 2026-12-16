const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { readHandler } = require('./institutional-read.cjs');
const { registrationHandler } = require('./student-registration.cjs');

initializeApp();
const db = getFirestore(process.env.FIRESTORE_DATABASE_ID || '(default)');
const options={region:'us-central1',maxInstances:4,timeoutSeconds:30};
const timestamp=()=>FieldValue.serverTimestamp();
exports.readInstitutional=onCall(options,readHandler(db,HttpsError,timestamp));
exports.registerInstitutionalStudents=onCall(options,registrationHandler(db,HttpsError,timestamp));
