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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "buketariy-api", databaseConfigured: Boolean(env.DB) });
    }

    const channelMatch = url.pathname.match(/^\\/api\\/orders\\/(BK-[A-Z0-9]+)\\/channel$/);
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
    const customerPhone = text(body.customerPhone, 40);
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
            order_description, channel, total_amount
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          publicId, customerName, customerPhone, text(body.deliveryType, 40) || "delivery",
          deliveryAddress, deliveryDate, deliveryTime, customerComment,
          orderDescription, channel, totalAmount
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
