import Keycloak from 'keycloak-js';

/**
 * Keycloak client. In Keycloak Admin, client campus-internal-team2 must have
 * Valid Redirect URI: https://localhost:7100/authorization
 */
const keycloak = new Keycloak({
  url: 'http://localhost:8081',
  realm: 'idcoder-realm',
  clientId: 'campus-internal-team2'
});

export default keycloak;
