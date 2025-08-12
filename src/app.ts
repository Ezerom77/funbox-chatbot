import { join } from "path";
import {
  createBot,
  createProvider,
  createFlow,
  addKeyword,
  EVENTS,
} from "@builderbot/bot";
import { MemoryDB as Database } from "@builderbot/bot";
import { BaileysProvider as Provider } from "@builderbot/provider-baileys";

const PORT = process.env.PORT ?? 3008;

// Flujo para la clase gratuita
const freeClassFlow = addKeyword<Provider, Database>([
  "si, quiero mi clase",
  "clase gratuita",
])
  .addAnswer(
    "¡Excelente! Por favor, envíame los siguientes datos para la reserva.",
    {}
  )
  .addAnswer(
    "Tu nombre completo:",
    { capture: true },
    async (ctx, { state }) => {
      await state.update({ nombre: ctx.body });
    }
  )
  .addAnswer(
    "Tu fecha de nacimiento:",
    { capture: true },
    async (ctx, { state }) => {
      await state.update({ fechaNac: ctx.body });
    }
  )
  .addAnswer(
    "Tu número de teléfono:",
    { capture: true },
    async (ctx, { state }) => {
      await state.update({ telefono: ctx.body });
    }
  )
  .addAnswer(
    "Tu email:",
    { capture: true },
    async (ctx, { state, endFlow }) => {
      await state.update({ email: ctx.body });
    },
    [] // Empty flow array since offerInfoFlow is not yet defined
  )
  .addAnswer(
    "¿Que dia preferis: Lunes, miércoles o viernes?",
    { capture: true },
    async (ctx, { state, endFlow }) => {
      await state.update({ diaClase: ctx.body });
    },
    [] // Empty flow array since offerInfoFlow is not yet defined
  )
  .addAnswer(
    "¿y en que horario? puede ser a las 11hs, a las 18hs o a las 19hs.",
    { capture: true },
    async (ctx, { state, endFlow }) => {
      await state.update({ horaClase: ctx.body });
      const finalData = state.getMyState();
      console.log("Datos de reserva:", finalData);
      return endFlow(
        `¡Listo! Tu reserva está hecha para el ${finalData.diaClase} a las ${finalData.horaClase}.\n¡Nos vemos!.`
      );
    },
    [] // Empty flow array since offerInfoFlow is not yet defined
  );

// Flujo para ofrecer la información y la clase de prueba
const offerInfoFlow = addKeyword<Provider, Database>(["si"])
  .addAnswer(["¡Perfecto! ahi van"])

  .addAnswer(`Acá tenes nuestros planes`, { media: "./assets/planes.jpg" })
  .addAnswer(`Estos son nuestros horarios`, { media: "./assets/horarios.jpg" })
  .addAnswer(`y un video para que nos conozcas mejor.`, {
    media: join(process.cwd(), "assets", "2video.mp4"),
  })

  .addAnswer(
    ["¿Te gustaría recibir una clase de prueba gratuita? (responde si o no)"],
    { capture: true, delay: 1000 },
    async (ctx, { gotoFlow }) => {
      if (ctx.body.toLocaleLowerCase().includes("si")) {
        return gotoFlow(freeClassFlow);
      }
    }
  );

// Flujo para las preguntas iniciales
const initialQuestionsFlow = addKeyword<Provider, Database>(["dale", "si"])
  .addAnswer(
    "¿Dónde nos conociste?",
    { capture: true },
    async (ctx, { state }) => {
      console.log("ctx.body (dondeConocio):", ctx.body);
      await state.update({ dondeConocio: ctx.body });
    }
  )
  .addAnswer("¿De qué zona sos?", { capture: true }, async (ctx, { state }) => {
    console.log("ctx.body (zona):", ctx.body);
    await state.update({ zona: ctx.body });
  })
  .addAnswer(
    "¿Cuándo fue la última vez que entrenaste?",
    { capture: true },
    async (ctx, { state, flowDynamic }) => {
      console.log("ctx.body (ultimaVezEntreno):", ctx.body);
      await state.update({ ultimaVezEntreno: ctx.body });
      const data = (await state.getMyState()) || {}; // Asegura que data sea un objeto vacío si state.get() devuelve undefined/null
      console.log("Datos del usuario (después de state.get()):", data);

      if (!data) {
        console.error(
          "Error: 'data' es undefined o null después de state.get()"
        );
        // Puedes añadir un fallBack o un mensaje de error al usuario aquí si lo deseas
        return;
      }

      await flowDynamic(
        `¡Muchas gracias por la información! Ahora, ¿te gustaría recibir nuestros planes, horarios y un video breve del gimnasio? (responde "si" o "no")`
      );
    }
  )
  .addAnswer("", { capture: true }, async (ctx, { gotoFlow, fallBack }) => {
    console.log("ctx.body en addAnswer final:", ctx.body);
    const response = ctx.body?.toLowerCase() ?? "";
    if (response.includes("si")) {
      return gotoFlow(offerInfoFlow);
    } else if (response.includes("no")) {
      return fallBack("Gracias por tu tiempo. ¡Que tengas un excelente día!");
    }
    return fallBack("Por favor, responde 'si' o 'no'.");
  });

// Flujo de bienvenida modificado
const welcomeDefault = addKeyword(EVENTS.WELCOME).addAnswer("Ey! Hola!");
const welcomeFlow = addKeyword<Provider, Database>([
  "hi",
  "hello",
  "hola",
  "buenas",
  "buenas tardes",
  "buenas noches",
  "como estás",
])
  .addAnswer([
    `¡Hola! ¡Gracias por comunicarte con Funbox!\nPara ayudarte mejor, me gustaría hacerte algunas preguntas para conocerte mejor.`,
  ])
  .addAnswer(
    "👉 Si estás de acuerdo, responde *Dale*",
    { capture: true, delay: 1000 },
    async (ctx, { gotoFlow, fallBack }) => {
      if (ctx.body.toLocaleLowerCase().includes("dale")) {
        return gotoFlow(initialQuestionsFlow);
      }
      return fallBack("Debes responder *Dale* para continuar.");
    }
  );

const main = async () => {
  const adapterFlow = createFlow([
    welcomeDefault,
    welcomeFlow,
    initialQuestionsFlow,
    offerInfoFlow,
    freeClassFlow,
  ]);

  const adapterProvider = createProvider(Provider);
  const adapterDB = new Database();

  const { httpServer } = await createBot({
    flow: adapterFlow,
    provider: adapterProvider,
    database: adapterDB,
  });

  httpServer(+PORT);
};

main();
