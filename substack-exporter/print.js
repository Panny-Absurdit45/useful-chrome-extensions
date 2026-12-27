// Shows the laid-out post and opens the print dialog ("Save as PDF").
chrome.storage.session.get('print').then(async ({ print }) => {
  if (!print) return document.body.append('Nothing to print: open the popup again from the post page.');
  document.title = print.name; // Chrome uses it as the PDF name
  document.documentElement.lang = print.lang;
  document.body.append(...toDom(print.nodes, document));
  await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
  window.print();
});
