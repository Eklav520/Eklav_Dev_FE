import { useEffect, useState } from "react";
import { getTenantHostname } from "./tenantHost";
import { tenantDisplayName, tenantNameLines } from "@/constants/tenantNames";

interface Tenant {
  name: string;
  fullName?: string;    // saved by the admin; empty when not filled in
  logo?: string;
  themeColor?: string;
  address?: string;     // shown under the college name in the site header
  displayName?: string; // full college name (falls back to name)
  nameLines?: string[]; // header lines when the full name has a "\n" (first line highlighted)
}

const useTenant = () => {
  const [tenant, setTenant] = useState<Tenant | null>(null);

  const baseURL = import.meta.env.VITE_API_BASE_URL;

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const domain = getTenantHostname(); // localhost can act as a college: see utils/tenantHost.ts

       /*  console.log("🌍 Frontend Domain:", domain);
        console.log("🌐 API Base URL:", baseURL); */

        const url = `${baseURL}/api/institute/tenant-config`;

        /* console.log("🚀 Calling API:", url); */

        const res = await fetch(url, {
          headers: {
            "Content-Type": "application/json",
            "x-tenant-domain": domain, // 🔥 IMPORTANT
          },
        });

        /* console.log("📡 Response Status:", res.status); */

        const text = await res.text(); // 🔥 read raw first
        /* console.log("📦 Raw Response:", text); */

        let data;
        try {
          data = JSON.parse(text);
        } catch (err) {
          console.error("❌ JSON Parse Error:", err);
          return;
        }

        /* console.log("✅ Parsed Data:", data); */

        if (data.success) {
          /* console.log("🎯 Tenant Found:", data.tenant); */
          setTenant({ ...data.tenant, displayName: tenantDisplayName(data.tenant?.name, domain, data.tenant?.fullName), nameLines: tenantNameLines(data.tenant?.name, domain, data.tenant?.fullName) });
        } else {
          /* console.warn("⚠️ API returned success: false", data); */
        }

      } catch (err) {
        console.error("❌ Tenant fetch error:", err);
      }
    };

    fetchTenant();
  }, [baseURL]);

  return tenant;
};

export default useTenant;