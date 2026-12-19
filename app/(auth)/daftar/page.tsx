import type { Metadata } from "next";
import { FormDaftar } from "./form-daftar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/src/components/ui/Card";
import { PageHeader } from "@/src/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Daftar | Tripleemat Security Assessor",
  description: "Daftarkan akun baru pada Tripleemat Security Assessor.",
};

export default function HalamanDaftar() {
  return (
    <main
      id="main-content"
      className="flex-1 w-full max-w-md mx-auto px-4 py-12 flex flex-col justify-center"
    >
      <PageHeader
        title="Daftar Akun"
        eyebrow="AUTENTIKASI"
        description="Buat akun baru (peran bawaan PENGGUNA)."
      />

      <Card variant="default">
        <CardHeader>
          <CardTitle as="h2" className="text-lg">
            Registrasi Pengguna
          </CardTitle>
          <CardDescription>
            Kata sandi minimal 8 karakter dan di-hash otomatis dengan scrypt.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormDaftar />
        </CardContent>
      </Card>
    </main>
  );
}
