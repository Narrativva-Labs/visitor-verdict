___TERMS_OF_SERVICE___

By creating or modifying this file you agree to Google Tag Manager's Community
Template Gallery Developer Terms of Service available at
https://developers.google.com/tag-manager/gallery-tos (or such other URL as
Google may provide), as modified from time to time.

___INFO___

{
  "type": "MACRO",
  "id": "cvt_temp_public_id",
  "version": 1,
  "securityGroups": [],
  "displayName": "VV - current class",
  "description": "Current validated Visitor Verdict class with verified server agent priority; falls back to the previous final class captured at detector start.",
  "containerContexts": [
    "WEB"
  ]
}

___TEMPLATE_PARAMETERS___

[]

___SANDBOXED_JS_FOR_WEB_TEMPLATE___

const copyFromWindow = require('copyFromWindow');
function validOperator(value) {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const rest = letters + '0123456789_-';
  if (typeof value !== 'string' || value.length < 1 || value.length > 32 || letters.indexOf(value.charAt(0)) === -1) return false;
  for (let i = 1; i < value.length; i++) {
    if (rest.indexOf(value.charAt(i)) === -1) return false;
  }
  return true;
}
function valid(value) {
  return value === 'human' || value === 'suspicious' || value === 'automated' || value === 'declared_agent';
}
const current = copyFromWindow('__visitorVerdict.class');
if (current === 'automated' || current === 'declared_agent') return current;
const server = {};
server.v = copyFromWindow('__visitorVerdictServer.v');
server.type = copyFromWindow('__visitorVerdictServer.type');
server.purpose = copyFromWindow('__visitorVerdictServer.purpose');
server.claim = copyFromWindow('__visitorVerdictServer.claim');
server.operator = copyFromWindow('__visitorVerdictServer.operator');
server.class = copyFromWindow('__visitorVerdictServer.class');
server.verification = copyFromWindow('__visitorVerdictServer.verification');
if (server.type !== 'crawler_verified' && server.purpose !== 'crawler' &&
    server.purpose !== 'intermediary' && server.claim !== 'server_intermediary' &&
    validOperator(server.operator) &&
    (server.class === 'declared_agent' && (server.claim === 'server_signature' || server.claim === 'server_ip') ||
     server.v === 1 && server.type === 'agent_verified' && (server.verification === 'signature_valid' || server.verification === 'ip_match' || server.verification === 'rdns_match'))) {
  return 'declared_agent';
}
if (valid(current)) return current;
const previous = copyFromWindow('__visitorVerdictLast');
if (valid(previous)) return previous;
return undefined;

___WEB_PERMISSIONS___

[
  {
    "instance": {
      "key": {
        "publicId": "access_globals",
        "versionId": "1"
      },
      "param": [
        {
          "key": "keys",
          "value": {
            "type": 2,
            "listItem": [
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdict.class"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictLast"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.v"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.type"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.purpose"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.claim"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.operator"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.class"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              },
              {
                "type": 3,
                "mapKey": [
                  {
                    "type": 1,
                    "string": "key"
                  },
                  {
                    "type": 1,
                    "string": "read"
                  },
                  {
                    "type": 1,
                    "string": "write"
                  },
                  {
                    "type": 1,
                    "string": "execute"
                  }
                ],
                "mapValue": [
                  {
                    "type": 1,
                    "string": "__visitorVerdictServer.verification"
                  },
                  {
                    "type": 8,
                    "boolean": true
                  },
                  {
                    "type": 8,
                    "boolean": false
                  },
                  {
                    "type": 8,
                    "boolean": false
                  }
                ]
              }
            ]
          }
        }
      ]
    },
    "clientAnnotations": {
      "isEditedByUser": true
    },
    "isRequired": true
  }
]

___TESTS___

scenarios:
- name: Current class wins
  code: |-
    mock('copyFromWindow', function(path) {
      return path === '__visitorVerdict.class' ? 'human' : undefined;
    });
    assertThat(runCode({})).isEqualTo('human');
    assertApi('copyFromWindow').wasNotCalledWith('__visitorVerdictLast');
- name: Previous class is the fallback
  code: |-
    mock('copyFromWindow', function(path) {
      return path === '__visitorVerdictLast' ? 'suspicious' : undefined;
    });
    assertThat(runCode({})).isEqualTo('suspicious');
- name: Unknown stays undefined
  code: |-
    mock('copyFromWindow', function() { return 'human\n'; });
    assertThat(runCode({})).isUndefined();

___NOTES___

Import in Templates > Variable Templates > New > Import. Create a variable with this template and use it in place of the Custom JavaScript VV - current class variable. Only the named client globals and seven server verdict fields are readable. Verified server agents take priority over human/suspicious; crawler/intermediary verdicts never promote. No storage, network, write, or execute permissions. The detector itself still needs the site CSP to allow its deployment.
