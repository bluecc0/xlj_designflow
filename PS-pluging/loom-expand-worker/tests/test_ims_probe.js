"use strict";

const assert = require("assert");
const { probeAdobeImsAuth, parseImsAccountsResponse } = require("../client/ims-probe.js");

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log("ok - " + name);
}

test("getCurrentImsUserId throws without fallback -> signedIn: null", () => {
  const res = probeAdobeImsAuth({
    getCurrentImsUserId() {
      throw new Error("IMS API unavailable");
    }
  });
  assert.strictEqual(res.signedIn, null);
  assert.ok(res.detail.includes("ims_query_error"));
});

test("getCurrentImsUserId throws -> continues to fallback and detects valid XML account", () => {
  let disconnectedRef = null;
  const res = probeAdobeImsAuth({
    getCurrentImsUserId() {
      throw new Error("IMS API unavailable");
    },
    imsConnect() {
      return "ref-1";
    },
    imsFetchAccounts(ref, type) {
      assert.strictEqual(ref, "ref-1");
      assert.strictEqual(type, "AdobeID");
      return '<?xml version="1.0"?><UserAccounts><UserAccount><UserID>designer@AdobeID</UserID></UserAccount></UserAccounts>';
    },
    imsDisconnect(ref) {
      disconnectedRef = ref;
    }
  });
  assert.strictEqual(res.signedIn, true);
  assert.strictEqual(res.detail, "ims_accounts_xml_present");
  assert.strictEqual(disconnectedRef, "ref-1");
});

test("getCurrentImsUserId throws -> continues to fallback and detects explicit empty XML", () => {
  const res = probeAdobeImsAuth({
    getCurrentImsUserId() {
      throw new Error("IMS API unavailable");
    },
    imsConnect() {
      return "ref-2";
    },
    imsFetchAccounts() {
      return "<UserAccounts></UserAccounts>";
    },
    imsDisconnect() {}
  });
  assert.strictEqual(res.signedIn, false);
  assert.strictEqual(res.detail, "ims_accounts_xml_empty");
});

test("imsConnect returns empty -> signedIn: null (not false)", () => {
  const res = probeAdobeImsAuth({
    imsConnect() {
      return "";
    },
    imsFetchAccounts() {
      throw new Error("should not be called");
    }
  });
  assert.strictEqual(res.signedIn, null);
  assert.strictEqual(res.detail, "ims_connect_failed");
});

test("empty XML variants -> signedIn: false", () => {
  for (const xml of [
    "<UserAccounts/>",
    "<UserAccounts />",
    "<UserAccounts></UserAccounts>",
    "<UserAccounts>  \n\t </UserAccounts>",
    '<?xml version="1.0" encoding="UTF-8"?><UserAccounts></UserAccounts>'
  ]) {
    const res = parseImsAccountsResponse(xml);
    assert.strictEqual(res.signedIn, false, "Expected false for: " + xml);
  }
});

test("non-empty error JSON response -> signedIn: null (not true)", () => {
  for (const payload of [
    '{"error":"service_unavailable"}',
    '{"errorCode":"IMS_DOWN"}',
    '{"status":"error","message":"failed"}',
    "{}",
    '{"foo":"bar"}',
    "service_unavailable"
  ]) {
    const res = parseImsAccountsResponse(payload);
    assert.strictEqual(res.signedIn, null, "Expected null for: " + payload);
  }
});

test("XML with unrecognized error child -> signedIn: null (not true or false)", () => {
  const res = parseImsAccountsResponse("<UserAccounts><Error>service_unavailable</Error></UserAccounts>");
  assert.strictEqual(res.signedIn, null);
  const res2 = parseImsAccountsResponse("<Error>not connected</Error>");
  assert.strictEqual(res2.signedIn, null);
});

test("JSON empty accounts array -> signedIn: false", () => {
  assert.strictEqual(parseImsAccountsResponse("[]").signedIn, false);
  assert.strictEqual(parseImsAccountsResponse('{"accounts":[]}').signedIn, false);
  assert.strictEqual(parseImsAccountsResponse('{"userAccounts":[]}').signedIn, false);
});

test("JSON valid account object -> signedIn: true", () => {
  const res = parseImsAccountsResponse('{"accounts":[{"userId":"u_123@AdobeID"}]}');
  assert.strictEqual(res.signedIn, true);
  assert.strictEqual(res.detail, "ims_accounts_json_present");
});

test("XML valid self-closing UserAccount with id attribute -> signedIn: true", () => {
  const res = parseImsAccountsResponse('<UserAccounts><UserAccount id="u_123@AdobeID"/></UserAccounts>');
  assert.strictEqual(res.signedIn, true);
  assert.strictEqual(res.detail, "ims_accounts_xml_present");
});

test("imsDisconnect is always called when imsFetchAccounts throws -> signedIn: null", () => {
  let disconnected = false;
  const res = probeAdobeImsAuth({
    imsConnect() {
      return "ref-err";
    },
    imsFetchAccounts() {
      throw new Error("timeout");
    },
    imsDisconnect(ref) {
      assert.strictEqual(ref, "ref-err");
      disconnected = true;
    }
  });
  assert.strictEqual(disconnected, true);
  assert.strictEqual(res.signedIn, null);
  assert.ok(res.detail.includes("ims_probe_exception"));
});

test("valid getCurrentImsUserId -> signedIn: true", () => {
  const res = probeAdobeImsAuth({
    getCurrentImsUserId() {
      return "ABC123@AdobeID";
    }
  });
  assert.strictEqual(res.signedIn, true);
  assert.strictEqual(res.detail, "ims_user_present");
});

console.log("\nAll " + passed + " IMS probe tests passed.");
