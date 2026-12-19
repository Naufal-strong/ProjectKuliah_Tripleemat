import type { Metadata } from "next";
import { FormMasuk } from "./form-masuk";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/src/components/ui/Card";
import { PageHeader } from "@/src/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Masuk | Tripleemat Security Assessor",
  description: "Masuk ke akun auditor Tripleemat Security Assessor.",
};

export default function HalamanMasuk() {
  return (
    <main
      id="main-content"
      className="flex-1 w-full max-w-md mx-auto px-4 py-12 flex flex-col justify-center"
    >
      <PageHeader
        title="Masuk"
        eyebrow="AUTENTIKASI"
        description="Masuk dengan email dan kata sandi akun Anda."
      />

      <Card variant="default">
        <CardHeader>
          <CardTitle as="h2" className="text-lg">
            Kredensial Akun
          </CardTitle>
          <CardDescription>
            Sesi dikelola aman oleh Better Auth dengan cookie HttpOnly.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormMasuk />
        </CardContent>
      </Card>
    </main>
  );
}
