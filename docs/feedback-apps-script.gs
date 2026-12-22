/**
 * FIRE Tracker feedback -> Google Sheet.
 *
 * Paste this into the sheet's Extensions > Apps Script, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Put the web app URL in src/lib/feedback.ts (FEEDBACK_ENDPOINT).
 *
 * Updating this code later: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The URL stays the same.
 *
 * One row per visitor's feedback: the emoji tap creates the row, and a note
 * (or a changed emoji) updates that same row, matched by its ID column.
 */
var HEADERS = ["When", "Reaction", "Message", "Page", "ID"];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000); // two quick sends can't both add a row
  try {
    var book = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = book.getSheetByName("Feedback") || book.insertSheet("Feedback");
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);

    var data = {};
    try {
      data = JSON.parse(e.postData.contents);
    } catch (err) {
      return ContentService.createTextOutput("bad request");
    }

    var id = clean(data.id, 40);
    var reaction = clean(data.reaction, 20);
    var message = clean(data.message, 1000);
    var page = clean(data.page, 20);

    var row = id ? findRow(sheet, id) : 0;
    if (row) {
      sheet.getRange(row, 2).setValue(reaction);
      if (message) sheet.getRange(row, 3).setValue(message);
      sheet.getRange(row, 1).setValue(new Date());
    } else {
      sheet.appendRow([new Date(), reaction, message, page, id]);
    }
    return ContentService.createTextOutput("ok");
  } finally {
    lock.releaseLock();
  }
}

/** A quick check page when you open the link in a browser. */
function doGet() {
  return ContentService.createTextOutput("Feedback is connected ✅");
}

/** Looks for the ID in the last 500 rows. Returns the row number, or 0. */
function findRow(sheet, id) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var start = Math.max(2, last - 499);
  var ids = sheet.getRange(start, 5, last - start + 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (ids[i][0] === id) return start + i;
  }
  return 0;
}

/** Short, plain text only. A leading = + - @ could run as a formula, so it's escaped. */
function clean(value, max) {
  var text = String(value || "").slice(0, max);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}
