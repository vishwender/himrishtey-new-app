import api from './client';
import { htmlToBlocks, htmlToText } from '../screens/account/information';

// One of the brand's information pages (about-us, privacy-policy,
// terms-and-conditions, refund-cancellation, child-safety):
// {title, content, blocks, updatedAt}, with the stored HTML already turned
// into plain text (content) and paragraphs with headings marked (blocks).
export async function getInformationPage(path) {
  const response = await api.get(path);
  const data = response.data?.data;
  return {
    title: typeof data?.title === 'string' ? data.title : '',
    content: htmlToText(data?.content),
    blocks: htmlToBlocks(data?.content),
    updatedAt: data?.updated_at ?? null,
  };
}
