(function (root) {
  "use strict";

  function hasNonEmptyAccountField(entry) {
    if (!entry) return false;
    if (typeof entry === "string") {
      var trimmed = entry.trim();
      return Boolean(trimmed) && !/^(null|undefined)$/i.test(trimmed);
    }
    if (typeof entry !== "object") return false;
    var keys = ["userId", "userID", "UserID", "id", "accountId", "userGuid", "email", "Email"];
    for (var i = 0; i < keys.length; i += 1) {
      var val = entry[keys[i]];
      if (typeof val === "string" && val.trim() && !/^(null|undefined)$/i.test(val.trim())) {
        return true;
      }
    }
    return false;
  }

  function parseImsAccountsResponse(raw) {
    if (typeof raw !== "string") {
      return { signedIn: null, detail: "ims_accounts_non_string" };
    }
    var text = raw.trim();
    if (!text) {
      return { signedIn: null, detail: "ims_accounts_blank" };
    }

    // XML 格式（Adobe CEP imsFetchAccounts 标准格式：<UserAccounts><UserAccount ...>...</UserAccount></UserAccounts>）
    if (text.charAt(0) === "<") {
      var cleaned = text
        .replace(/<\?xml[\s\S]*?\?>/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .trim();

      if (!/^<UserAccounts\b/i.test(cleaned)) {
        return { signedIn: null, detail: "ims_accounts_unknown_xml" };
      }

      // 自闭合空节点：<UserAccounts/> 或 <UserAccounts />
      if (/^<UserAccounts\b[^>]*\/>$/i.test(cleaned)) {
        return { signedIn: false, detail: "ims_accounts_xml_empty" };
      }

      var wrapperMatch = cleaned.match(/^<UserAccounts\b[^>]*>([\s\S]*)<\/UserAccounts>$/i);
      if (!wrapperMatch) {
        return { signedIn: null, detail: "ims_accounts_xml_malformed" };
      }

      var inner = wrapperMatch[1].trim();
      if (!inner) {
        return { signedIn: false, detail: "ims_accounts_xml_empty" };
      }

      var accountTagRe = /<UserAccount\b([^>]*)(?:\/>|>([\s\S]*?)<\/UserAccount>)/gi;
      var match;
      var foundTagCount = 0;
      var validAccountCount = 0;
      while ((match = accountTagRe.exec(inner)) !== null) {
        foundTagCount += 1;
        var attrs = String(match[1] || "").trim();
        var body = String(match[2] || "").replace(/<[^>]+>/g, " ").trim();
        var hasAttrId = /\b(?:id|userId|userID|email)\s*=\s*["'][^"']+["']/i.test(attrs);
        if (hasAttrId || body.length > 0) {
          validAccountCount += 1;
        }
      }

      if (validAccountCount > 0) {
        return { signedIn: true, detail: "ims_accounts_xml_present" };
      }
      if (foundTagCount === 0) {
        // 含未知子节点（如 <Error>...</Error>），不能判为已登录，也不能武断判为未登录
        return { signedIn: null, detail: "ims_accounts_xml_unrecognized_children" };
      }
      return { signedIn: null, detail: "ims_accounts_xml_empty_account_node" };
    }

    // JSON 格式
    if (text.charAt(0) === "{" || text.charAt(0) === "[") {
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (_jsonErr) {
        return { signedIn: null, detail: "ims_accounts_invalid_json" };
      }
      if (!parsed || typeof parsed !== "object") {
        return { signedIn: null, detail: "ims_accounts_unknown_json" };
      }
      if (
        parsed.error ||
        parsed.error_code ||
        parsed.errorCode ||
        String(parsed.status || "").toLowerCase() === "error"
      ) {
        return { signedIn: null, detail: "ims_accounts_json_error" };
      }

      var list = null;
      if (Array.isArray(parsed)) {
        list = parsed;
      } else if (Array.isArray(parsed.accounts)) {
        list = parsed.accounts;
      } else if (Array.isArray(parsed.userAccounts)) {
        list = parsed.userAccounts;
      } else if (Array.isArray(parsed.UserAccounts)) {
        list = parsed.UserAccounts;
      }

      if (list === null) {
        return { signedIn: null, detail: "ims_accounts_unknown_json" };
      }
      if (list.length === 0) {
        return { signedIn: false, detail: "ims_accounts_json_empty" };
      }
      for (var i = 0; i < list.length; i += 1) {
        if (hasNonEmptyAccountField(list[i])) {
          return { signedIn: true, detail: "ims_accounts_json_present" };
        }
      }
      return { signedIn: null, detail: "ims_accounts_json_unrecognized_entries" };
    }

    return { signedIn: null, detail: "ims_accounts_unknown_format" };
  }

  /**
   * 严格三态探测 Adobe IMS 登录态：
   * - signedIn: true  -> 确认存在有效 Adobe 账号
   * - signedIn: false -> 确认账号列表/用户 ID 明确为空（且未发生 API 异常）
   * - signedIn: null  -> API 不可用、抛出异常、连接失败或返回未知格式（不覆盖原始错误码）
   */
  function probeAdobeImsAuth(cepObj) {
    var cep = cepObj || (typeof window !== "undefined" ? window.__adobe_cep__ : null);
    if (!cep) {
      return { signedIn: null, detail: "cep_unavailable" };
    }

    var primaryEmpty = false;
    var primaryError = null;

    if (typeof cep.getCurrentImsUserId === "function") {
      try {
        var uid = String(cep.getCurrentImsUserId() || "").trim();
        if (uid && !/^(null|undefined)$/i.test(uid)) {
          return { signedIn: true, detail: "ims_user_present" };
        }
        primaryEmpty = true;
      } catch (e1) {
        primaryError = "ims_query_error:" + String((e1 && e1.message) || e1);
      }
    }

    // 无论主查询为空还是抛异常，只要备用接口存在就继续探测
    if (typeof cep.imsConnect === "function" && typeof cep.imsFetchAccounts === "function") {
      try {
        var ref = cep.imsConnect();
        if (!ref) {
          return { signedIn: null, detail: primaryError ? (primaryError + ";ims_connect_failed") : "ims_connect_failed" };
        }
        var accountsRaw = "";
        try {
          accountsRaw = cep.imsFetchAccounts(ref, "AdobeID");
        } finally {
          try { if (typeof cep.imsDisconnect === "function") cep.imsDisconnect(ref); } catch (_dcErr) {}
        }
        var parsed = parseImsAccountsResponse(accountsRaw);
        if (parsed.signedIn !== null) {
          return parsed;
        }
        return {
          signedIn: null,
          detail: primaryError ? (primaryError + ";" + parsed.detail) : parsed.detail
        };
      } catch (e2) {
        var fbErr = "ims_probe_exception:" + String((e2 && e2.message) || e2);
        return { signedIn: null, detail: primaryError ? (primaryError + ";" + fbErr) : fbErr };
      }
    }

    if (primaryError) {
      return { signedIn: null, detail: primaryError };
    }
    if (primaryEmpty) {
      return { signedIn: false, detail: "ims_user_empty" };
    }
    return { signedIn: null, detail: "ims_api_not_exposed" };
  }

  var api = {
    parseImsAccountsResponse: parseImsAccountsResponse,
    probeAdobeImsAuth: probeAdobeImsAuth
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.__worker = root.__worker || {};
    root.__worker.imsProbe = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
