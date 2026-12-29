export const scales = {
  birthday: [
    'Geburtstag',
    'Wo bleibt mein Foto?',
    'Eine Kamera schreibt in ein lokales Album. Was passiert beim Neuladen?',
  ],
  festival: [
    'Festival',
    'Brauchen fünf Kameras fünf Alben?',
    'Fünf Kennungen, ein gemeinsamer Speicherbereich. Die Kamera gehört zum Bildnamen.',
  ],
  campaign: [
    'Kampagne',
    'Darf es die Nummer 1 dreimal geben?',
    'Jeder Ort führt sein eigenes Album. Der Ortsname trennt auch zwei erste Fotos.',
  ],
}
export const places = ['Port Echo', 'Relay Park', 'Arcade Square']
export const lessons = [
  [
    'Flüchtiges Foto',
    'birthday',
    'Bleibt ein Foto nach dem Neustart im Arbeitsspeicher?',
    ['Ja', 'Nein'],
    1,
    'Der Speicher gehört zur laufenden Seite. Ein neuer Start verwirft ihn. Das Album auf dem Gerät bleibt getrennt.',
  ],
  [
    'Speicher tauschen',
    'birthday',
    'Muss sich die Speicherfunktion ändern?',
    ['Ja', 'Nur die Bindung'],
    1,
    'Effect fordert einen PhotoStore an. Ein Layer liefert Arbeitsspeicher oder IndexedDB. Dieser Wechsel verschiebt keine vorhandenen Bilder und braucht keinen Alchemy-Plan.',
  ],
  [
    'Vier Kameras mehr',
    'festival',
    'Vier Kameras mehr. Was muss der Aufbauplan ändern?',
    [
      'Vier neue Datenbanken',
      'Zwei bestehende Ressourcen anpassen',
      'Eine neue Speicherfunktion',
    ],
    1,
    'Die lokale Alchemy-Aufzeichnung zeigt zwei Aktualisierungen und keine Neuanlage. Der Katalog bleibt derselbe. Der Zähler erteilt keine Rechte.',
  ],
  [
    'Drucker hinzufügen',
    'festival',
    'Ist ein Auftrag schon ein Ausdruck?',
    ['Ja', 'Nein'],
    1,
    'Erst wird ein Ziel eingerichtet. Danach sendet die Anwendung einen Auftrag. Der virtuelle Drucker kann ihn abschließen. Papier wurde nie ausgegeben.',
  ],
  [
    'Der Aufkleber',
    'birthday',
    'Muss Alchemy für eine Kopie etwas ändern?',
    ['Ja', 'Nein'],
    1,
    'Eine abgeleitete Datei ändert das Bild. Die Infrastruktur bleibt im lokalen Kontrollversuch unverändert.',
  ],
  [
    'Etwas fehlt',
    'festival',
    'Die Registrierung wurde verändert. Was stellt die Reparatur wieder her?',
    ['Alle Bilddateien', 'Die Registrierung'],
    1,
    'Der Provider erkennt die Abweichung. Ein Abgleich stellt die Registrierung wieder her. Er ersetzt keine verlorenen Bilddaten.',
  ],
  [
    'Wer darf es sehen?',
    'festival',
    'Macht ein Herz ein Foto öffentlich?',
    ['Ja', 'Nein'],
    1,
    'Merken, prüfen und freigeben sind eigene Entscheidungen. Beim Widerruf bleibt das Original im Album.',
  ],
  [
    'Dreimal Nummer 1',
    'campaign',
    'Kollidieren zwei erste Fotos?',
    ['Ja', 'Nicht mit getrennten Kennungen'],
    1,
    'Der vollständige Schlüssel enthält den Ort. Es sind logische Bereiche auf einem Gerät. Weltweiter Betrieb ist offen.',
  ],
  [
    'Festival schließen',
    'festival',
    'Löscht eine kleinere Konfiguration die Bilder?',
    ['Ja', 'Nein'],
    1,
    'Die Verkleinerung ändert die Konfiguration. Löschen, Aufbewahren und Entziehen von Zugriffsrechten brauchen eigene Regeln.',
  ],
  [
    'Wo die These endet',
    'festival',
    'Wer legt eine neue Freigaberegel fest?',
    ['Der Speicher', 'Die Anwendung und Menschen'],
    1,
    'Die Speicheroperation bleibt gleich. Eine öffentliche Bühne braucht eine zusätzliche Entscheidung. Der Code für diese Entscheidung kommt hinzu.',
  ],
]
export const nativeRun = {
  3: 'five',
  4: 'printer',
  5: 'sticker',
  6: 'repair',
  9: 'back',
}
export const labels = [
  'Was blieb gleich?',
  'Was änderte sich?',
  'Warum ist das wichtig?',
  'Woher wissen wir das?',
]
