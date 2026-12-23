import { describe, expect, it } from 'vitest';
import { POSITION_OHNE_TEXT, positionsText } from './freigabe-positionstext';

describe('positionsText', () => {
  it('zeigt die Beschreibung, nicht den internen Kurztext', () => {
    const text = positionsText({
      bezeichnung: 'INTERN 12',
      beschreibungHtml: '<p>Einrichtung und Schulung im Büro</p>',
    });
    expect(text).toEqual({
      art: 'html',
      html: '<p>Einrichtung und Schulung im Büro</p>',
    });
  });

  it('sanitisiert die Beschreibung, bevor sie ausgegeben wird', () => {
    const text = positionsText({
      bezeichnung: null,
      beschreibungHtml: '<p onclick="alert(1)">Feuerverzinkt<script>alert(1)</script></p>',
    });
    expect(text).toEqual({ art: 'html', html: '<p>Feuerverzinkt</p>' });
  });

  it('behaelt die erlaubte Formatierung aus dem Rich-Text-Editor', () => {
    const text = positionsText({
      bezeichnung: null,
      beschreibungHtml: '<p><strong>Schulung</strong> im Büro</p><ul><li>8 Stunden</li></ul>',
    });
    expect(text).toEqual({
      art: 'html',
      html: '<p><strong>Schulung</strong> im Büro</p><ul><li>8 Stunden</li></ul>',
    });
  });

  it('faellt auf den Kurztext zurueck, wenn keine Beschreibung gepflegt ist', () => {
    expect(positionsText({ bezeichnung: 'Gelaender Muster kurz', beschreibungHtml: null })).toEqual({
      art: 'kurztext',
      text: 'Gelaender Muster kurz',
    });
  });

  it('faellt auch bei leerem String auf den Kurztext zurueck', () => {
    expect(positionsText({ bezeichnung: 'Winkelprofil 50x50', beschreibungHtml: '' })).toEqual({
      art: 'kurztext',
      text: 'Winkelprofil 50x50',
    });
  });

  it('erkennt einen leeren Editor-Absatz als keine Beschreibung', () => {
    expect(
      positionsText({ bezeichnung: 'Flachstahl 30x8', beschreibungHtml: '<p>&nbsp;</p>' }),
    ).toEqual({ art: 'kurztext', text: 'Flachstahl 30x8' });
  });

  it('erkennt eine reine Umbruchkette als keine Beschreibung', () => {
    expect(
      positionsText({ bezeichnung: 'Flachstahl 30x8', beschreibungHtml: '<p><br><br></p>' }),
    ).toEqual({ art: 'kurztext', text: 'Flachstahl 30x8' });
  });

  it('wertet eine Beschreibung, die nur aus verbotenen Tags besteht, als leer', () => {
    expect(
      positionsText({ bezeichnung: 'Rohr 42,4x2,6', beschreibungHtml: '<img src="x" onerror="alert(1)">' }),
    ).toEqual({ art: 'kurztext', text: 'Rohr 42,4x2,6' });
  });

  it('nimmt einen Kurztext aus reinen Leerzeichen nicht als Ersatz', () => {
    expect(positionsText({ bezeichnung: '   ', beschreibungHtml: null })).toEqual({
      art: 'platzhalter',
      text: POSITION_OHNE_TEXT,
    });
  });

  it('zeigt einen Platzhalter, wenn beides fehlt – nie eine leere Zeile mit Preis', () => {
    expect(positionsText({ bezeichnung: null, beschreibungHtml: null })).toEqual({
      art: 'platzhalter',
      text: POSITION_OHNE_TEXT,
    });
  });

  it('liefert nie einen leeren Text', () => {
    const faelle = [
      { bezeichnung: null, beschreibungHtml: null },
      { bezeichnung: '', beschreibungHtml: '' },
      { bezeichnung: undefined as unknown as null, beschreibungHtml: undefined as unknown as null },
    ];
    for (const fall of faelle) {
      const text = positionsText(fall);
      expect(text.art === 'html' ? text.html : text.text).not.toBe('');
    }
  });
});
