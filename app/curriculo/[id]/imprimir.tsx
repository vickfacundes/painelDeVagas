"use client";
import { Button } from "@/components/ui";

export function Imprimir() {
  return <Button variant="primary" onClick={() => window.print()}>Imprimir / salvar PDF</Button>;
}
