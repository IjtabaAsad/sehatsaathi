"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { PatientAppView } from "@/components/PatientAppView";

function PairedPatientContent() {
  const params = useParams<{ code: string }>();
  const code = params?.code ? decodeURIComponent(params.code) : undefined;
  return <PatientAppView patientIdentifier={code} />;
}

export default function PairedPatientPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F9F4F1] text-sm text-[#755760]">
          Loading Parent App...
        </div>
      }
    >
      <PairedPatientContent />
    </Suspense>
  );
}
