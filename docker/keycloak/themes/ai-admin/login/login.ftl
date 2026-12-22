<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password'); section>
    <#if section = "header">
        ${msg("loginAccountTitle")}
    <#elseif section = "form">
        <#if realm.password>
            <form id="kc-form-login" action="${url.loginAction}" method="post" onsubmit="trimLoginFields(); login.disabled = true; return true;">
                <#if !usernameHidden??>
                    <label for="username">
                        <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
                    </label>
                    <input id="username" name="username" type="text" value="${(login.username!'')}" autofocus autocomplete="username" dir="ltr"
                           aria-invalid="<#if messagesPerField.existsError('username','password')>true</#if>" />
                </#if>

                <label for="password">${msg("password")}</label>
                <div class="password">
                    <input id="password" name="password" type="password" autocomplete="current-password" dir="ltr"
                           aria-invalid="<#if messagesPerField.existsError('username','password')>true</#if>"
                           <#if usernameHidden??>autofocus</#if> />
                    <button type="button" data-password-toggle aria-controls="password">${msg("showPassword")}</button>
                </div>

                <#if messagesPerField.existsError('username','password')>
                    <p class="field-error" role="alert">${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}</p>
                </#if>

                <#if realm.rememberMe && !usernameHidden??>
                    <label class="remember" for="rememberMe">
                        <input id="rememberMe" name="rememberMe" type="checkbox" <#if login.rememberMe??>checked</#if> />
                        ${msg("rememberMe")}
                    </label>
                </#if>

                <#if realm.resetPasswordAllowed>
                    <p class="links"><a href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a></p>
                </#if>

                <input type="hidden" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>/>
                <input id="kc-login" name="login" type="submit" value="${msg("doLogIn")}" />
            </form>
            <script>
                function trimLoginFields() {
                    ["username", "password"].forEach(function (id) {
                        var input = document.getElementById(id);
                        if (input) {
                            input.value = input.value.trim();
                        }
                    });
                }
                ["username", "password"].forEach(function (id) {
                    var input = document.getElementById(id);
                    if (input) {
                        input.addEventListener("blur", function () {
                            input.value = input.value.trim();
                        });
                    }
                });
                document.querySelector("[data-password-toggle]").addEventListener("click", function (event) {
                    var input = document.getElementById("password");
                    var showing = input.type === "text";
                    input.type = showing ? "password" : "text";
                    event.currentTarget.textContent = showing ? "${msg('showPassword')}" : "${msg('hidePassword')}";
                });
            </script>
        </#if>
    </#if>
</@layout.registrationLayout>
