import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SectionComponent } from './section';

@Component({ template: '<p>Contenu</p>' })
class Page {}

describe('SectionComponent (onglets d’une pièce)', () => {
  it('affiche les onglets de la pièce et marque celui de la page ouverte', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'studio',
            component: SectionComponent,
            data: { room: 'studio' },
            children: ['record', 'outils', 'table'].map((path) => ({ path, component: Page })),
          },
        ]),
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/studio/outils');
    const links = [...harness.routeNativeElement!.querySelectorAll<HTMLAnchorElement>('nav a')];
    expect(links.map((a) => a.textContent!.trim())).toEqual(['Record', 'Outils', 'Table']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/studio/record', '/studio/outils', '/studio/table']);
    expect(links[1].getAttribute('aria-current')).toBe('page');
    expect(links[1].classList).toContain('on');
    expect(harness.routeNativeElement!.textContent).toContain('Contenu');

    links[2].click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/studio/table');
  });
});
