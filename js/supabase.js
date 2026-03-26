(function () {
  const SUPABASE_URL = "https://lwyxoiemrxatcxnfsbvv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_OXbKNYuzWGKxSvNaKEVhew_SnzSoq-d";

  function buildUrl(path, query) {
    const url = new URL(`${SUPABASE_URL}/rest/v1/${path}`);

    Object.entries(query || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    });

    return url.toString();
  }

  async function request(path, options = {}) {
    const {
      method = "GET",
      query = {},
      body,
      prefer
    } = options;

    const headers = {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`
    };

    if (prefer) headers.Prefer = prefer;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || `Erro Supabase (${response.status})`);
    }

    if (response.status === 204) return null;

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return response.json();
    }

    return response.text();
  }

  async function list(table, options = {}) {
    const pageSize = options.pageSize || 1000;
    const results = [];
    let offset = 0;

    while (true) {
      const query = {
        select: options.select || "*",
        limit: pageSize,
        offset
      };

      if (options.order) {
        query.order = options.order;
      }

      Object.assign(query, options.filters || {});

      const page = await request(table, { query });
      results.push(...page);

      if (!Array.isArray(page) || page.length < pageSize) {
        break;
      }

      offset += pageSize;
    }

    return results;
  }

  async function insert(table, rows) {
    const payload = Array.isArray(rows) ? rows : [rows];
    return request(table, {
      method: "POST",
      body: payload,
      prefer: "return=representation"
    });
  }

  async function update(table, filters, payload) {
    return request(table, {
      method: "PATCH",
      query: filters,
      body: payload,
      prefer: "return=representation"
    });
  }

  async function remove(table, filters) {
    return request(table, {
      method: "DELETE",
      query: filters
    });
  }

  window.appDb = {
    list,
    insert,
    update,
    remove,
    config: {
      url: SUPABASE_URL
    }
  };
})();
