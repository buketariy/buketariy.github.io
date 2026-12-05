const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });

const text = (value, max = 500) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function validInteger(value, min = 0, max = 100000000) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

const SESSION_TTL_SECONDS = 8 * 60 * 60;

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function signSession(payload, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return base64url(new Uint8Array(signature));
}

async function validAdminSession(request, env) {
  if (!env.ADMIN_SESSION_SECRET) return null;
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|; )buketariy_admin=([^;]+)/);
  if (!match) return null;
  const parts = match[1].split(".");
  if (parts.length !== 2) return null;
  try {
    const payload = new TextDecoder().decode(fromBase64url(parts[0]));
    const [role, expiryText] = payload.split(":");
    const expiry = Number(expiryText);
    if (!["owner", "staff"].includes(role) || !Number.isSafeInteger(expiry) || expiry < Math.floor(Date.now() / 1000)) return null;
    const expected = await signSession(payload, env.ADMIN_SESSION_SECRET);
    return expected === parts[1] ? role : null;
  } catch {
    return null;
  }
}

function sameOrigin(request, url) {
  const origin = request.headers.get("Origin");
  return !origin || origin === url.origin;
}

async function adminRoute(request, env, url) {
  if (!env.DB) return json({ ok: false, error: "Database binding is not configured" }, 503);

  if (url.pathname === "/api/admin/login" && request.method === "POST") {
    if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
    if (!env.ADMIN_PASSWORD || !env.ADMIN_STAFF_PASSWORD || !env.ADMIN_SESSION_SECRET) {
      const diagnostics = {
        ADMIN_PASSWORD: Boolean(env.ADMIN_PASSWORD),
        ADMIN_STAFF_PASSWORD: Boolean(env.ADMIN_STAFF_PASSWORD),
        ADMIN_SESSION_SECRET: Boolean(env.ADMIN_SESSION_SECRET)
      };
      return json({
        ok: false,
        error: "Admin secrets are not configured (ADMIN_PASSWORD=" + diagnostics.ADMIN_PASSWORD +
          ", ADMIN_STAFF_PASSWORD=" + diagnostics.ADMIN_STAFF_PASSWORD +
          ", ADMIN_SESSION_SECRET=" + diagnostics.ADMIN_SESSION_SECRET + ")"
      }, 503);
    }
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    const supplied = text(body.password, 300);
    const matches = expected => {
      const suppliedBytes = new TextEncoder().encode(supplied);
      const expectedBytes = new TextEncoder().encode(expected);
      let mismatch = suppliedBytes.length ^ expectedBytes.length;
      const length = Math.max(suppliedBytes.length, expectedBytes.length);
      for (let i = 0; i < length; i++) mismatch |= (suppliedBytes[i] || 0) ^ (expectedBytes[i] || 0);
      return mismatch === 0;
    };
    const role = matches(env.ADMIN_PASSWORD) ? "owner" :
      matches(env.ADMIN_STAFF_PASSWORD) ? "staff" : null;
    if (!role) return json({ ok: false, error: "Неверный пароль" }, 401);
    const payload = role + ":" + String(Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS);
    const signature = await signSession(payload, env.ADMIN_SESSION_SECRET);
    const token = base64url(new TextEncoder().encode(payload)) + "." + signature;
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "set-cookie": "buketariy_admin=" + token + "; Path=/; Max-Age=" + SESSION_TTL_SECONDS + "; HttpOnly; Secure; SameSite=Strict"
      }
    });
  }

  if (url.pathname === "/api/admin/logout" && request.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "set-cookie": "buketariy_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict"
      }
    });
  }

  const role = await validAdminSession(request, env);
  if (!role) return json({ ok: false, error: "Требуется вход администратора" }, 401);

  if (url.pathname === "/api/admin/me" && request.method === "GET") {
    return json({ ok: true, role, canDelete: role === "owner" });
  }

  if (url.pathname === "/api/admin/orders" && request.method === "GET") {
    const status = text(url.searchParams.get("status"), 30);
    const query = text(url.searchParams.get("q"), 100);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
    const clauses = [];
    const params = [];
    if (status && status !== "all") { clauses.push("status = ?"); params.push(status); }
    if (query) {
      clauses.push("(public_id LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR recipient_phone LIKE ?)");
      const pattern = "%" + query.replace(/[\\%_]/g, "\\$&") + "%";
      params.push(pattern, pattern, pattern, pattern);
    }
    const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
    const rows = await env.DB.prepare(
      "SELECT * FROM orders" + where + " ORDER BY id DESC LIMIT ?"
    ).bind(...params, limit).all();
    return json({ ok: true, orders: rows.results || [] });
  }

  const detailMatch = url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)$/);
  if (detailMatch && request.method === "GET") {
    const order = await env.DB.prepare("SELECT * FROM orders WHERE public_id = ?").bind(detailMatch[1]).first();
    if (!order) return json({ ok: false, error: "Заявка не найдена" }, 404);
    const items = await env.DB.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").bind(order.id).all();
    const events = await env.DB.prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC").bind(order.id).all();
    return json({ ok: true, order, items: items.results || [], events: events.results || [] });
  }

  const contactMatch = url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/contacts$/);
  if (contactMatch && request.method === "POST") {
    if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    const contactType = text(body.contactType, 30);
    const note = text(body.note, 2000);
    const allowedTypes = ["call", "message", "meeting", "other"];
    if (!allowedTypes.includes(contactType) || !note) {
      return json({ ok: false, error: "Укажите тип контакта и результат общения" }, 400);
    }
    const order = await env.DB.prepare("SELECT id FROM orders WHERE public_id = ?").bind(contactMatch[1]).first();
    if (!order) return json({ ok: false, error: "Заявка не найдена" }, 404);
    const typeLabels = { call: "Звонок", message: "Сообщение", meeting: "Встреча", other: "Другое" };
    const actorLabel = role === "owner" ? "Главный администратор" : "Сотрудник";
    await env.DB.prepare("INSERT INTO order_events (order_id, event_type, description) VALUES (?, 'contact', ?)")
      .bind(order.id, actorLabel + " · " + typeLabels[contactType] + ": " + note).run();
    return json({ ok: true, saved: true });
  }

  const deleteMatch = url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)$/);
  if (deleteMatch && request.method === "DELETE") {
    if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
    if (role !== "owner") return json({ ok: false, error: "Недостаточно прав для удаления" }, 403);
    const order = await env.DB.prepare("SELECT id FROM orders WHERE public_id = ?").bind(deleteMatch[1]).first();
    if (!order) return json({ ok: false, error: "Заявка не найдена" }, 404);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM order_items WHERE order_id = ?").bind(order.id),
      env.DB.prepare("DELETE FROM order_events WHERE order_id = ?").bind(order.id),
      env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(order.id)
    ]);
    return json({ ok: true, deleted: true });
  }

  const assignMatch = url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/assign$/);
  if (assignMatch && request.method === "PATCH") {
    if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    const assignedTo = text(body.assignedTo, 100);
    const order = await env.DB.prepare("SELECT id FROM orders WHERE public_id = ?").bind(assignMatch[1]).first();
    if (!order) return json({ ok: false, error: "Заявка не найдена" }, 404);
    await env.DB.prepare("UPDATE orders SET assigned_to = ?, updated_at = datetime('now') WHERE id = ?").bind(assignedTo, order.id).run();
    await env.DB.prepare("INSERT INTO order_events (order_id, event_type, description) VALUES (?, 'assigned', ?)").bind(order.id, assignedTo ? "Ответственный назначен: " + assignedTo : "Ответственный снят").run();
    return json({ ok: true, assignedTo });
  }

  const statusMatch = url.pathname.match(/^\/api\/admin\/orders\/(BK-[A-Z0-9]+)\/status$/);
  if (statusMatch && request.method === "PATCH") {
    if (!sameOrigin(request, url)) return json({ ok: false, error: "Origin not allowed" }, 403);
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
    const allowed = ["new", "accepted", "in_progress", "completed", "cancelled"];
    if (!allowed.includes(body.status)) return json({ ok: false, error: "Недопустимый статус" }, 400);
    const order = await env.DB.prepare("SELECT id, status FROM orders WHERE public_id = ?").bind(statusMatch[1]).first();
    if (!order) return json({ ok: false, error: "Заявка не найдена" }, 404);
    await env.DB.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(body.status, order.id).run();
    await env.DB.prepare("INSERT INTO order_events (order_id, event_type, description) VALUES (?, 'status_changed', ?)")
      .bind(order.id, "Статус изменён: " + order.status + " → " + body.status).run();
    return json({ ok: true, updated: true });
  }

  return json({ ok: false, error: "Not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "buketariy-api", databaseConfigured: Boolean(env.DB) });
    }

    if (url.pathname.startsWith("/api/admin/")) {
      return adminRoute(request, env, url);
    }

    const channelMatch = url.pathname.match(/^\/api\/orders\/(BK-[A-Z0-9]+)\/channel$/);
    if (channelMatch && request.method === "PATCH") {
      if (!env.DB) return json({ ok: false, error: "Database binding DB is not configured" }, 503);
      let update;
      try { update = await request.json(); } catch { return json({ ok: false, error: "Invalid JSON" }, 400); }
      if (!["telegram", "max"].includes(update.channel)) {
        return json({ ok: false, error: "Invalid channel" }, 400);
      }
      try {
        const order = await env.DB.prepare("SELECT id FROM orders WHERE public_id = ?")
          .bind(channelMatch[1]).first();
        if (!order) return json({ ok: false, error: "Order not found" }, 404);
        await env.DB.prepare("UPDATE orders SET channel = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(update.channel, order.id).run();
        await env.DB.prepare("INSERT INTO order_events (order_id, event_type, description) VALUES (?, 'channel_selected', ?)")
          .bind(order.id, "Клиент выбрал канал: " + update.channel).run();
        return json({ ok: true, updated: true });
      } catch {
        return json({ ok: false, error: "Could not update order channel" }, 500);
      }
    }

    if (url.pathname !== "/api/orders") {
      return env.ASSETS.fetch(request);
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "Method not allowed" }, 405);
    }

    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) {
      return json({ ok: false, error: "Origin not allowed" }, 403);
    }

    if (!env.DB) {
      return json({ ok: false, error: "Database binding DB is not configured" }, 503);
    }

    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return json({ ok: false, error: "Expected application/json" }, 415);
    }

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 32000) {
      return json({ ok: false, error: "Request too large" }, 413);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    const customerName = text(body.customerName, 100);
    const customerPhoneRaw = text(body.customerPhone, 40);
    const phoneDigits = customerPhoneRaw.replace(/\D/g, "");
    const normalizedPhoneDigits =
      phoneDigits.length === 11 && (phoneDigits[0] === "7" || phoneDigits[0] === "8")
        ? phoneDigits.slice(1)
        : phoneDigits;
    if (normalizedPhoneDigits.length !== 10) {
      return json({ ok: false, error: "Phone number must contain exactly 10 digits after +7" }, 400);
    }
    const customerPhone = "+7" + normalizedPhoneDigits;
    const recipientPhoneRaw = text(body.recipientPhone, 40);
    const recipientDigits = recipientPhoneRaw.replace(/\D/g, "");
    const normalizedRecipientDigits =
      recipientDigits.length === 11 && (recipientDigits[0] === "7" || recipientDigits[0] === "8")
        ? recipientDigits.slice(1)
        : recipientDigits;
    if (recipientPhoneRaw && normalizedRecipientDigits.length !== 10) {
      return json({ ok: false, error: "Recipient phone must contain exactly 10 digits after +7" }, 400);
    }
    const recipientPhone = recipientPhoneRaw ? "+7" + normalizedRecipientDigits : "";
    const orderDescription = text(body.orderDescription, 5000);
    const deliveryAddress = text(body.deliveryAddress, 500);
    const deliveryDate = text(body.deliveryDate, 20);
    const deliveryTime = text(body.deliveryTime, 80);
    const customerComment = text(body.customerComment, 2000);
    const channel = body.channel;
    const totalAmount = body.totalAmount ?? 0;
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerPhone || !orderDescription || !deliveryAddress || !deliveryDate) {
      return json({ ok: false, error: "Required order fields are missing" }, 400);
    }
    if (!["telegram", "max"].includes(channel)) {
      return json({ ok: false, error: "Invalid channel" }, 400);
    }
    if (!validInteger(totalAmount) || items.length > 50) {
      return json({ ok: false, error: "Invalid amount or item count" }, 400);
    }

    const normalizedItems = [];
    for (const item of items) {
      const productName = text(item.productName, 200);
      const quantity = item.quantity;
      const unitPrice = item.unitPrice;
      const lineTotal = item.lineTotal;
      if (!productName || !validInteger(quantity, 1, 1000) ||
          !validInteger(unitPrice) || !validInteger(lineTotal)) {
        return json({ ok: false, error: "Invalid order item" }, 400);
      }
      normalizedItems.push({ productName, quantity, unitPrice, lineTotal });
    }

    const publicId = "BK-" + crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();

    try {
      const statements = [
        env.DB.prepare(`
          INSERT INTO orders (
            public_id, customer_name, customer_phone, delivery_type,
            delivery_address, delivery_date, delivery_time, customer_comment,
            order_description, channel, total_amount, recipient_phone
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          publicId, customerName, customerPhone, text(body.deliveryType, 40) || "delivery",
          deliveryAddress, deliveryDate, deliveryTime, customerComment,
          orderDescription, channel, totalAmount, recipientPhone
        )
      ];

      await env.DB.batch(statements);
      const orderRow = await env.DB.prepare(
        "SELECT id FROM orders WHERE public_id = ?"
      ).bind(publicId).first();

      if (!orderRow) {
        return json({ ok: false, error: "Order could not be confirmed" }, 500);
      }

      if (normalizedItems.length) {
        const itemStatements = normalizedItems.map((item) =>
          env.DB.prepare(`
            INSERT INTO order_items (order_id, product_name, quantity, unit_price, line_total)
            VALUES (?, ?, ?, ?, ?)
          `).bind(orderRow.id, item.productName, item.quantity, item.unitPrice, item.lineTotal)
        );
        await env.DB.batch(itemStatements);
      }

      await env.DB.prepare(`
        INSERT INTO order_events (order_id, event_type, description)
        VALUES (?, 'created', 'Заявка сохранена через сайт')
      `).bind(orderRow.id).run();

      return json({ ok: true, publicId, saved: true }, 201);
    } catch (error) {
      return json({ ok: false, error: "Could not save order" }, 500);
    }
  }
};
