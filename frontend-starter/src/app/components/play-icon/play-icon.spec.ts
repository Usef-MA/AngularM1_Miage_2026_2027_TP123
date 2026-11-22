import { TestBed } from '@angular/core/testing';
import { PAUSE_PATHS, PLAY_PATHS, PlayIconComponent } from './play-icon';

/** Nombre de points d'un chemin fait de M / L. */
const points = (d: string) => d.match(/[ML]/g)?.length ?? 0;

describe('PlayIconComponent (M1)', () => {
  it('deux chemins de 4 points chacun, dans les deux états : la transition est possible', () => {
    for (const d of [...PLAY_PATHS, ...PAUSE_PATHS]) expect(points(d)).toBe(4);
  });

  it('triangle en pause, deux barres pendant la lecture', () => {
    const fixture = TestBed.createComponent(PlayIconComponent);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const paths = () => [...host.querySelectorAll('path')].map((p) => p.getAttribute('d'));
    expect(paths()).toEqual([...PLAY_PATHS]);
    expect(host.getAttribute('aria-hidden')).toBe('true');

    fixture.componentRef.setInput('playing', true);
    fixture.detectChanges();
    expect(paths()).toEqual([...PAUSE_PATHS]);
    expect(host.classList).toContain('playing');
  });
});
