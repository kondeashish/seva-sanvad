'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { qrService, asskService, adminService } from '@/services/data-service';
import { UserRole } from '@seva-sanvad/shared';
import { toast } from 'sonner';
import { QrCode, Download, Search, Archive } from 'lucide-react';

export default function QrCodePage() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const [centers, setCenters] = useState<any[]>([]);
  const [qrData, setQrData] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Location filters (ADMIN only) — cascade District → Taluka → Village → ASSK Centre.
  const [districts, setDistricts] = useState<any[]>([]);
  const [talukas, setTalukas] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);
  const [districtFilter, setDistrictFilter] = useState('');
  const [talukaFilter, setTalukaFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  // ASSK Centre is filtered client-side from the already-loaded centers ('' = all).
  const [centerFilter, setCenterFilter] = useState('');

  const isAdmin = user?.role === UserRole.ADMIN;

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    if (![UserRole.VLE, UserRole.ADMIN].includes(user?.role as UserRole)) {
      router.push('/dashboard');
      return;
    }
    if (user?.role === UserRole.ADMIN) {
      loadDistricts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user, router]);

  // Reload centers whenever the location filters change (server-side filtering).
  useEffect(() => {
    if (!isAuthenticated) return;
    if (![UserRole.VLE, UserRole.ADMIN].includes(user?.role as UserRole))
      return;
    loadCenters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user, districtFilter, talukaFilter, villageFilter]);

  const loadDistricts = async () => {
    const res = await adminService.listDistricts();
    if (res.success) setDistricts(res.data || []);
  };

  const loadTalukas = async (districtId: string) => {
    const res = await adminService.listTalukas(districtId);
    if (res.success) setTalukas(res.data || []);
  };

  const loadVillages = async (talukaId: string) => {
    const res = await adminService.listVillages(talukaId);
    if (res.success) setVillages(res.data || []);
  };

  const loadCenters = async () => {
    setLoading(true);
    const params: Record<string, string> = { limit: '100' };
    if (user?.role === UserRole.VLE && user.assk_center_id) {
      params.assk_center_id = user.assk_center_id;
    }
    if (districtFilter) params.district_id = districtFilter;
    if (talukaFilter) params.taluka_id = talukaFilter;
    if (villageFilter) params.village_id = villageFilter;
    const res = await asskService.listCenters(params);
    if (res.success) setCenters(res.data || []);
    setLoading(false);
  };

  // The Radix Select uses the sentinel 'all' for "no filter" (empty value is disallowed).
  const handleDistrictChange = (value: string) => {
    const v = value === 'all' ? '' : value;
    setDistrictFilter(v);
    setTalukaFilter('');
    setVillageFilter('');
    setCenterFilter('');
    setTalukas([]);
    setVillages([]);
    if (v) loadTalukas(v);
  };

  const handleTalukaChange = (value: string) => {
    const v = value === 'all' ? '' : value;
    setTalukaFilter(v);
    setVillageFilter('');
    setCenterFilter('');
    setVillages([]);
    if (v) loadVillages(v);
  };

  const handleVillageChange = (value: string) => {
    setVillageFilter(value === 'all' ? '' : value);
    setCenterFilter('');
  };

  const handleCenterChange = (value: string) => {
    setCenterFilter(value === 'all' ? '' : value);
  };

  const filteredCenters = useMemo(() => {
    let list = centerFilter
      ? centers.filter((c) => c.id === centerFilter)
      : centers;
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          String(c.name ?? '')
            .toLowerCase()
            .includes(q) ||
          String(c.kiosk_id ?? '')
            .toLowerCase()
            .includes(q) ||
          String(c.vle_name ?? '')
            .toLowerCase()
            .includes(q),
      );
    }
    return list;
  }, [centers, search, centerFilter]);

  const generateQr = async (centerId: string) => {
    const res = await qrService.generate(centerId, 'base64');
    if (res.success && res.data?.base64) {
      setQrData((prev) => ({ ...prev, [centerId]: res.data.base64 }));
      toast.success('QR code generated');
    } else {
      toast.error('Failed to generate QR code');
    }
  };

  const generateAll = async () => {
    if (!filteredCenters.length) return;
    const res = await qrService.generateBulk(
      filteredCenters.map((c) => c.id),
      'base64',
    );
    if (res.success && Array.isArray(res.data)) {
      const next: Record<string, string> = {};
      res.data.forEach((item: { center_id: string; base64: string }) => {
        if (item.center_id && item.base64) next[item.center_id] = item.base64;
      });
      setQrData((prev) => ({ ...prev, ...next }));
      toast.success('Bulk QR generation complete');
    } else {
      toast.error('Bulk QR generation failed');
    }
  };

  const downloadQr = (centerId: string, kioskId: string) => {
    const data = qrData[centerId];
    if (!data) return;
    const link = document.createElement('a');
    link.href = data;
    link.download = `seva-sanvad-qr-${kioskId}.png`;
    link.click();
  };

  // Download every QR in the current (filtered) scope as a single ZIP.
  const downloadAllZip = async () => {
    if (!filteredCenters.length) return;
    setDownloading(true);
    const ok = await qrService.downloadZip(filteredCenters.map((c) => c.id));
    if (ok) toast.success('QR codes downloaded');
    else toast.error('Failed to download ZIP');
    setDownloading(false);
  };

  return (
    <DashboardLayout
      title="QR Code"
      subtitle="Generate print-ready ASSK desk QR codes linked to kiosk feedback URLs"
      actions={
        isAdmin ? (
          <div className="flex gap-2">
            <Button
              onClick={generateAll}
              disabled={loading || !filteredCenters.length}
            >
              <QrCode className="h-4 w-4 mr-2" />
              Generate All
            </Button>
            <Button
              variant="outline"
              onClick={downloadAllZip}
              disabled={downloading || loading || !filteredCenters.length}
            >
              <Archive className="h-4 w-4 mr-2" />
              {downloading ? 'Preparing...' : 'Download ZIP'}
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search by kiosk, center, or VLE..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {isAdmin && (
          <>
            <Select
              value={districtFilter || 'all'}
              onValueChange={handleDistrictChange}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Districts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Districts</SelectItem>
                {districts.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={talukaFilter || 'all'}
              onValueChange={handleTalukaChange}
              disabled={!districtFilter}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Talukas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Talukas</SelectItem>
                {talukas.map((tal) => (
                  <SelectItem key={tal.id} value={tal.id}>
                    {tal.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={villageFilter || 'all'}
              onValueChange={handleVillageChange}
              disabled={!talukaFilter}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Villages/Cities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Villages/Cities</SelectItem>
                {villages.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={centerFilter || 'all'}
              onValueChange={handleCenterChange}
              disabled={!centers.length}
            >
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="All ASSK Centres" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All ASSK Centres</SelectItem>
                {centers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.kiosk_id} — {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {loading ? (
        <p>Loading centers...</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredCenters.map((center) => (
            <Card key={center.id}>
              <CardHeader>
                <CardTitle className="text-base">{center.name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Kiosk: {center.kiosk_id}
                </p>
                {center.vle_name && (
                  <p className="text-xs text-muted-foreground">
                    VLE: {center.vle_name}
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {qrData[center.id] && (
                  <div className="flex flex-col items-center gap-2 rounded-lg border bg-white p-4">
                    {/* The kiosk's identifying details (Kiosk-Id, VLE, District, Taluka,
                        Village/City) are baked into the image below the QR, so the same
                        labels show on screen and on the printed/downloaded copy. */}
                    <img
                      src={qrData[center.id]}
                      alt={`QR ${center.kiosk_id}`}
                      className="w-full max-w-[150px] object-contain"
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => generateQr(center.id)}>
                    <QrCode className="h-4 w-4 mr-1" />
                    Generate
                  </Button>
                  {qrData[center.id] && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => downloadQr(center.id, center.kiosk_id)}
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
