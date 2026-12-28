import React from 'react';
import { getTemplateById, FONT_OPTIONS, DENSITY_OPTIONS } from '../data/templateCatalog';
import {
  HarvardClassicTemplate,
  JakesLatexTemplate,
  WallStreetFinanceTemplate,
  AtsCleanProTemplate,
} from './AtsClassicTemplates';
import {
  StockholmMinimalTemplate,
  CSCorpSignatureTemplate,
  DublinSplitTemplate,
  GenevaSwissTemplate,
} from './ModernCorporateTemplates';
import {
  ExecutiveSlateTemplate,
  BoardroomSerifTemplate,
  VanguardDirectorTemplate,
} from './ExecutiveTemplates';
import {
  SiliconValleyDevTemplate,
  TerminalCarbonTemplate,
  CloudArchitectTemplate,
} from './TechTemplates';
import {
  MilanEditorialTemplate,
  TokyoModernTemplate,
  CoralStudioTemplate,
  NordicTimelineTemplate,
} from './CreativeTemplates';
import {
  OxfordAcademicTemplate,
  FresherCampusProTemplate,
} from './AcademicTemplates';

const TEMPLATE_COMPONENT_MAP = {
  'harvard-classic': HarvardClassicTemplate,
  'jakes-latex': JakesLatexTemplate,
  'wall-street-finance': WallStreetFinanceTemplate,
  'ats-clean-pro': AtsCleanProTemplate,
  'stockholm-minimal': StockholmMinimalTemplate,
  'cscorp-signature': CSCorpSignatureTemplate,
  'dublin-split': DublinSplitTemplate,
  'geneva-swiss': GenevaSwissTemplate,
  'executive-slate': ExecutiveSlateTemplate,
  'boardroom-serif': BoardroomSerifTemplate,
  'vanguard-director': VanguardDirectorTemplate,
  'silicon-valley-dev': SiliconValleyDevTemplate,
  'terminal-dark-header': TerminalCarbonTemplate,
  'cloud-architect': CloudArchitectTemplate,
  'milan-editorial': MilanEditorialTemplate,
  'tokyo-modern': TokyoModernTemplate,
  'coral-studio': CoralStudioTemplate,
  'nordic-timeline': NordicTimelineTemplate,
  'oxford-academic': OxfordAcademicTemplate,
  'fresher-campus-pro': FresherCampusProTemplate,
};

const TemplateRenderer = ({
  templateId = 'cscorp-signature',
  data,
  accentColor = null,
  fontOverride = 'default',
  densityId = 'balanced',
  hiddenSections = [],
  className = '',
}) => {
  const meta = getTemplateById(templateId);
  const Component = TEMPLATE_COMPONENT_MAP[meta.id] || CSCorpSignatureTemplate;

  const accent = accentColor || meta.defaultAccent || '#ea580c';
  const fontObj = FONT_OPTIONS.find((f) => f.id === fontOverride);
  const fontFamily = fontObj?.family || null;
  const density = DENSITY_OPTIONS.find((d) => d.id === densityId) || DENSITY_OPTIONS[1];

  const enrichedData = {
    ...data,
    _hidden: hiddenSections || [],
  };

  return (
    <div className={`cv-paper-a4 ${className}`}>
      <Component
        data={enrichedData}
        accent={accent}
        fontFamily={fontFamily}
        density={density}
      />
    </div>
  );
};

export default TemplateRenderer;
