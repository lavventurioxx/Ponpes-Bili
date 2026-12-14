"use client";

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { collection, DocumentData, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { hashApplicantName } from '@/lib/registration';

type RegistrationStatus = {
  id: string;
  namaLengkapHash: string;
  status: string;
  submittedAt: string;
};

function isRegistrationStatus(data: DocumentData): data is Omit<RegistrationStatus, 'id'> {
  return typeof data.namaLengkapHash === 'string'
    && typeof data.status === 'string'
    && typeof data.submittedAt === 'string';
}

function formatSubmittedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Tanggal tidak tersedia'
    : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function getStatusClass(status: string): string {
  if (status === 'Diterima') return 'bg-emerald-100 text-emerald-800';
  if (status === 'Ditolak') return 'bg-red-100 text-red-800';
  return 'bg-amber-100 text-amber-800';
}

export default function RegistrationStatusPage() {
  const [applicantName, setApplicantName] = useState('');
  const [results, setResults] = useState<RegistrationStatus[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const displayName = applicantName.trim().replace(/\s+/g, ' ');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = applicantName.trim().replace(/\s+/g, ' ');
    setError('');
    setResults([]);

    if (name.length < 2 || name.length > 120) {
      setError('Masukkan nama lengkap calon santri (2 sampai 120 karakter).');
      return;
    }

    setIsLoading(true);
    try {
      const statusQuery = query(
        collection(db, 'status_pendaftaran'),
        where('namaLengkapHash', '==', await hashApplicantName(name)),
        limit(10)
      );
      const snapshot = await getDocs(statusQuery);
      const statuses = snapshot.docs
        .map((statusDocument) => {
          const data = statusDocument.data();
          return isRegistrationStatus(data) ? { ...data, id: statusDocument.id } : null;
        })
        .filter((status): status is RegistrationStatus => status !== null);

      if (statuses.length === 0) {
        setError(snapshot.empty
          ? 'Pendaftaran dengan nama tersebut tidak ditemukan. Periksa ejaan nama. Untuk pendaftaran lama, minta admin membuka dashboard sekali untuk memperbarui data status.'
          : 'Ringkasan status belum lengkap. Silakan hubungi admin.');
        return;
      }

      setResults(statuses);
    } catch (lookupError) {
      console.error('Gagal mengecek status pendaftaran:', lookupError);
      const errorCode = typeof lookupError === 'object' && lookupError !== null && 'code' in lookupError
        ? String(lookupError.code)
        : '';
      setError(errorCode === 'permission-denied'
        ? 'Firebase belum mengizinkan pencarian status. Admin perlu memperbarui Firestore Rules, lalu deploy rules ke Firebase.'
        : errorCode === 'failed-precondition'
          ? 'Pencarian status memerlukan konfigurasi indeks Firestore. Hubungi admin untuk memeriksa Firebase.'
          : 'Status belum dapat dimuat. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <section className="bg-emerald-800 py-16 text-white">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-4xl font-bold">Cek Status Pendaftaran</h1>
          <p className="mt-3 text-emerald-100">Masukkan nama lengkap calon santri sesuai formulir pendaftaran.</p>
        </div>
      </section>

      <section className="min-h-[60vh] bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-xl rounded-2xl bg-white p-8 shadow-lg">
          <form onSubmit={handleSubmit}>
            <label htmlFor="applicant-name" className="block text-sm font-semibold text-gray-700">Nama Lengkap Calon Santri</label>
            <input
              id="applicant-name"
              type="text"
              value={applicantName}
              onChange={(event) => setApplicantName(event.target.value)}
              maxLength={120}
              minLength={2}
              required
              autoComplete="name"
              placeholder="Contoh: Muhammad Al Fatih"
              className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200"
            />
            <button type="submit" disabled={isLoading} className="mt-4 w-full rounded-lg bg-emerald-700 px-5 py-3 font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
              {isLoading ? 'Memeriksa...' : 'Lihat Status'}
            </button>
          </form>

          {error && <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

          {results.length > 0 && (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-gray-600">
                {results.length === 1 ? 'Status pendaftaran ditemukan.' : `Ditemukan ${results.length} pendaftaran dengan nama yang sama.`}
              </p>
              {results.map((result) => (
                <article key={result.id} className="rounded-xl border border-gray-200 p-5">
                  <p className="font-bold text-gray-900">{displayName}</p>
                  <p className="mt-3 text-sm text-gray-500">Tanggal pendaftaran</p>
                  <p className="text-sm font-medium text-gray-800">{formatSubmittedAt(result.submittedAt)}</p>
                  <p className="mt-4 text-sm text-gray-500">Status</p>
                  <span className={`mt-1 inline-block rounded-full px-4 py-2 text-sm font-bold ${getStatusClass(result.status)}`}>{result.status}</span>
                  {result.status === 'Diterima' && (
                    <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                      Selamat, pendaftaran Anda diterima. Silakan hubungi admin melalui WhatsApp untuk tindak lanjut.
                    </p>
                  )}
                </article>
              ))}
              {results.length === 10 && (
                <p className="text-sm text-gray-500">Hasil dibatasi hingga 10 pendaftaran. Hubungi admin jika Anda belum menemukan data yang dicari.</p>
              )}
            </div>
          )}

          <div className="mt-8 text-center">
            <Link href="/penerimaan-santri-baru/daftar" className="text-sm font-semibold text-emerald-700 hover:text-emerald-900">Kembali ke formulir pendaftaran</Link>
          </div>
        </div>
      </section>
    </>
  );
}
