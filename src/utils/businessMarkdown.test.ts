import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProfileCompleteness,
  createEmptyBusinessProfile,
  generateBusinessMarkdown,
  generateTemplateMarkdown,
  parseBusinessMarkdown,
  validateBusinessProfile,
} from './businessMarkdown';

test('generateBusinessMarkdown and parseBusinessMarkdown round-trip all requested fields', () => {
  const profile = {
    ...createEmptyBusinessProfile(),
    businessName: 'Anadolu Kahve Evi',
    address: 'Moda Cad. No:45, Kadıköy / İstanbul',
    websiteUrl: 'https://anadolukahve.com.tr',
    phone: '+90 216 555 11 22',
    whatsapp: '+90 532 555 11 22',
    email: 'iletisim@anadolukahve.com.tr',
    metaUrl: 'https://instagram.com/anadolukahveevi',
    xUrl: 'https://x.com/anadolukahve',
    pinterestUrl: 'https://pinterest.com/anadolukahve',
    tiktokUrl: 'https://tiktok.com/@anadolukahve',
    foundedDate: '2018',
    serviceSubject: 'Üçüncü dalga kahve ve pastane',
    serviceArea: 'Kadıköy ve İstanbul Anadolu Yakası',
    mission: 'Misafirlerimize her gün taze kavrulmuş kahve ve sıcak ortam sunmak.',
    vision: 'Bölgenin en sevilen bağımsız kahve markası olmak.',
    employees: '6 kişilik uzman barista ve mutfak ekibi.',
    detailedServices: 'Filtre kahve, espresso çeşitleri, günlük ekşi mayalı sandviçler.',
    workingHours: '08:00 - 23:00',
    brandToneNotes: 'Samimi, sıcak ve çözüm odaklı.',
  };

  const md = generateBusinessMarkdown(profile);
  assert.ok(md.includes('# Anadolu Kahve Evi'));
  assert.ok(md.includes('https://pinterest.com/anadolukahve'));
  assert.ok(md.includes('https://tiktok.com/@anadolukahve'));

  const parsed = parseBusinessMarkdown(md);
  assert.equal(parsed.businessName, 'Anadolu Kahve Evi');
  assert.equal(parsed.address, 'Moda Cad. No:45, Kadıköy / İstanbul');
  assert.equal(parsed.whatsapp, '+90 532 555 11 22');
  assert.equal(parsed.metaUrl, 'https://instagram.com/anadolukahveevi');
  assert.equal(parsed.xUrl, 'https://x.com/anadolukahve');
  assert.equal(parsed.pinterestUrl, 'https://pinterest.com/anadolukahve');
  assert.equal(parsed.tiktokUrl, 'https://tiktok.com/@anadolukahve');
  assert.equal(parsed.foundedDate, '2018');
  assert.equal(parsed.mission, profile.mission);
  assert.equal(parsed.vision, profile.vision);
  assert.equal(parsed.employees, profile.employees);
  assert.equal(parsed.detailedServices, profile.detailedServices);
});

test('validateBusinessProfile rejects missing required fields and bad email', () => {
  const empty = createEmptyBusinessProfile();
  const errors = validateBusinessProfile(empty);
  assert.ok(errors.businessName);
  assert.ok(errors.serviceSubject);
  assert.ok(errors.address);
  assert.ok(errors.detailedServices);

  const invalidEmail = {
    ...empty,
    businessName: 'Test İşletme',
    serviceSubject: 'Danışmanlık',
    address: 'Ankara',
    detailedServices: 'Kurumsal danışmanlık',
    email: 'yanlis-eposta',
  };
  const emailErrors = validateBusinessProfile(invalidEmail);
  assert.equal(Object.keys(emailErrors).length, 1);
  assert.ok(emailErrors.email);
});

test('calculateProfileCompleteness reports score and parses template cleanly', () => {
  const templateMd = generateTemplateMarkdown();
  const parsed = parseBusinessMarkdown(templateMd);
  const merged = { ...createEmptyBusinessProfile(), ...parsed };
  const stats = calculateProfileCompleteness(merged, templateMd);

  assert.equal(stats.hasContext, true);
  assert.equal(stats.missingCore.length, 0);
  assert.ok(stats.percent >= 80);
});
