const { analyze } = require("../lib/core");
onmessage = ({ data: { source, revision, uri } }) => {
  try {
    postMessage(analyze(source, { revision, uri }));
  } catch (e) {
    postMessage({
      revision,
      ok: false,
      diagnostics: [
        {
          message: e.message,
          severity: "error",
          code: "S000",
          line: 1,
          span: { start: 0, end: 1 },
        },
      ],
    });
  }
};
