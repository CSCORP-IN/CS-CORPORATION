import React from 'react';
import { Mail, Phone, MapPin, Globe, Linkedin, Github } from 'lucide-react';

export function hexToRgba(hex, alpha = 0.1) {
  if (!hex || typeof hex !== 'string') return `rgba(234, 88, 12, ${alpha})`;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(234, 88, 12, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatRange(start, end, current) {
  const s = (start || '').trim();
  const e = current ? 'Present' : (end || '').trim();
  if (s && e) return `${s} – ${e}`;
  return s || e || '';
}

export function isSectionVisible(hiddenSections = [], key, data) {
  if (hiddenSections.includes(key)) return false;
  switch (key) {
    case 'summary':
      return Boolean(data?.summary?.trim());
    case 'experience':
      return Array.isArray(data?.experience) && data.experience.length > 0;
    case 'education':
      return Array.isArray(data?.education) && data.education.length > 0;
    case 'skills':
      return Array.isArray(data?.skills) && data.skills.some((s) => (s.items || []).length > 0);
    case 'projects':
      return Array.isArray(data?.projects) && data.projects.length > 0;
    case 'certifications':
      return Array.isArray(data?.certifications) && data.certifications.length > 0;
    case 'languages':
      return Array.isArray(data?.languages) && data.languages.length > 0;
    case 'awards':
      return Array.isArray(data?.awards) && data.awards.length > 0;
    case 'custom':
      return Array.isArray(data?.customSection?.items) && data.customSection.items.length > 0;
    default:
      return true;
  }
}

export function getContactItems(personal = {}) {
  const items = [];
  if (personal.email) items.push({ key: 'email', label: personal.email, Icon: Mail });
  if (personal.phone) items.push({ key: 'phone', label: personal.phone, Icon: Phone });
  if (personal.location) items.push({ key: 'location', label: personal.location, Icon: MapPin });
  if (personal.website) items.push({ key: 'website', label: personal.website, Icon: Globe });
  if (personal.linkedin) items.push({ key: 'linkedin', label: personal.linkedin, Icon: Linkedin });
  if (personal.github) items.push({ key: 'github', label: personal.github, Icon: Github });
  return items;
}

export function flattenSkills(skills = []) {
  return skills.flatMap((g) => g.items || []).filter(Boolean);
}

export const AvatarBadge = ({ personal, accent, size = 76, rounded = '9999px', border = '2px solid rgba(255,255,255,0.25)' }) => {
  if (personal?.photo) {
    return (
      <img
        src={personal.photo}
        alt={personal.fullName || 'Profile'}
        style={{
          width: size,
          height: size,
          borderRadius: rounded,
          objectFit: 'cover',
          border,
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        background: `linear-gradient(135deg, ${accent}, #09090b)`,
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: Math.round(size * 0.34),
        letterSpacing: '0.04em',
        border,
        flexShrink: 0,
      }}
    >
      {getInitials(personal?.fullName)}
    </div>
  );
};
