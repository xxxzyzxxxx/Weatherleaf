// Set the embedded layout before any preview elements are parsed.
const displayQuery = new URLSearchParams(location.search);
if (displayQuery.has('desktop') || (displayQuery.has('wide') && displayQuery.has('embedded'))) {
  document.body.classList.add('desktop');
}
