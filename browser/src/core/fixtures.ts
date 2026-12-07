import { BoothId, EventId, type Booth, type PartyEvent } from "./model.ts";

export const MIA = EventId("mia-7th-birthday");
export const FESTIVAL = EventId("lakeside-festival");
export const WEDDING = EventId("hartmann-wedding");

export const FIXTURE_EVENTS: ReadonlyArray<PartyEvent> = [
  { eventId: MIA, title: "Mia's 7th birthday", kind: "birthday", captions: false },
  { eventId: FESTIVAL, title: "Lakeside festival", kind: "festival", captions: true },
  { eventId: WEDDING, title: "Hartmann wedding", kind: "wedding", captions: true },
];

export const FIXTURE_BOOTHS: ReadonlyArray<Booth> = [
  { boothId: BoothId("living-room"), eventId: MIA, label: "Living room", hue: 20 },
  { boothId: BoothId("main-stage"), eventId: FESTIVAL, label: "Main stage", hue: 200 },
  { boothId: BoothId("food-court"), eventId: FESTIVAL, label: "Food court", hue: 120 },
  { boothId: BoothId("beach-bar"), eventId: FESTIVAL, label: "Beach bar", hue: 280 },
  { boothId: BoothId("garden"), eventId: WEDDING, label: "Garden", hue: 330 },
];
