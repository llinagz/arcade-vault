import { Resend } from "resend";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  const name = body?.name;
  const email = body?.email;
  const msg = body?.msg;

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof msg !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !msg.trim()
  ) {
    return Response.json(
      { error: "Faltan campos obligatorios." },
      { status: 400 }
    );
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  const { error } = await resend.emails.send({
    from: "onboarding@resend.dev",
    to: process.env.CONTACT_EMAIL!,
    subject: `Nuevo mensaje de contacto de ${name}`,
    text: `Nombre: ${name}\nEmail: ${email}\nMensaje:\n${msg}`,
  });

  if (error) {
    return Response.json(
      { error: "No se pudo enviar el mensaje." },
      { status: 500 }
    );
  }

  return Response.json({ ok: true });
}
